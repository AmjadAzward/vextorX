import os
import hashlib
from contextvars import ContextVar
from pathlib import Path
from functools import lru_cache
from threading import Lock
from sqlalchemy.pool import NullPool, StaticPool
from contextlib import contextmanager
from datetime import UTC, datetime

from dotenv import load_dotenv
from sqlalchemy import create_engine, event, text

load_dotenv(".env")
db = create_engine(
    "sqlite:///" + os.getenv("DB_PATH", "vectorx.db"),
    connect_args={"timeout": 15, "check_same_thread": False},
)


@event.listens_for(db, "connect")
def connect(conn, _):
    conn.execute("pragma foreign_keys=on")
    conn.execute("pragma journal_mode=wal")


migrations = [
    """
create table collections(id integer primary key autoincrement,name text unique,description text,dimension integer,metric text,model text,metadata text,created text,updated text);
create table documents(id integer primary key autoincrement,collection_id integer references collections on delete cascade,name text,digest text,bytes integer,created text,unique(collection_id,digest));
create table chunks(id integer primary key,document_id integer references documents on delete cascade,position integer,content text);
create index by_document on chunks(document_id);
create table vectors(id integer primary key autoincrement,collection_id integer references collections on delete cascade,chunk_id integer unique references chunks on delete cascade,data blob,metadata text,created text);
create index by_collection on vectors(collection_id);
create table searches(id integer primary key,collection_id integer references collections on delete cascade,engine text,metric text,ms real,hits integer,created text);
create table benchmarks(id integer primary key autoincrement,config text,created text);
create table results(run integer references benchmarks on delete cascade,engine text,data text,primary key(run,engine));
create table activity(id integer primary key,action text,created text,total integer);
create table settings(id integer primary key,data text)
""",
    """
create table graph_cache(slot integer primary key, collection_id integer references collections on delete cascade, version text, metric text, digest text, graph blob);
create virtual table passages using fts5(content,content='chunks',content_rowid='id');
insert into passages(passages) values('rebuild');
create trigger passage_added after insert on chunks begin insert into passages(rowid,content) values(new.id,new.content); end;
create trigger passage_removed after delete on chunks begin insert into passages(passages,rowid,content) values('delete',old.id,old.content); end
""",
]


workspace_root = os.getenv("WORKSPACE_DIR")
empty = create_engine(
    "sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False}
)
current = ContextVar("current", default=db)
creation_lock = Lock()


@lru_cache(maxsize=64)
def workspace_db(path):
    engine = create_engine(
        "sqlite:///" + str(path), poolclass=NullPool, connect_args={"timeout": 10}
    )
    event.listen(engine, "connect", connect)
    with creation_lock:
        migrate(engine)
    return engine


def select_workspace(token, write):
    root = Path(workspace_root)
    root.mkdir(exist_ok=True, parents=True)
    path = root / (hashlib.sha256(token.encode()).hexdigest() + ".db")
    if not path.exists() and not write:
        return empty
    if write:
        import shutil

        if shutil.disk_usage(root).free < 50_000_000 or (
            not path.exists() and len(list(root.glob("*.db"))) >= 1500
        ):
            raise ValueError("Workspace storage full")
        if path.exists() and path.stat().st_size > 12_000_000:
            with workspace_db(path).connect() as conn:
                used = (
                    conn.exec_driver_sql("pragma page_count").scalar()
                    - conn.exec_driver_sql("pragma freelist_count").scalar()
                )
                if (
                    used * conn.exec_driver_sql("pragma page_size").scalar()
                    > 12_000_000
                ):
                    raise ValueError(
                        "Workspace size limit reached. Delete unused data."
                    )
    return workspace_db(path)


def migrate(target=db):
    with target.begin() as conn:
        conn.exec_driver_sql("begin immediate")
        version = conn.exec_driver_sql("pragma user_version").scalar()
        for i, script in enumerate(migrations[version:], version + 1):
            for sql in script.split(";\n"):
                conn.exec_driver_sql(sql)
            conn.exec_driver_sql(f"pragma user_version={i}")


migrate(empty)


def now():
    return datetime.now(UTC).isoformat()


class Store:
    def __init__(self, conn):
        self.conn = conn

    def run(self, sql, **params):
        return self.conn.execute(text(sql), params)

    def all(self, sql, **params):
        return [dict(r) for r in self.run(sql, **params).mappings()]

    def one(self, sql, **params):
        row = self.run(sql, **params).mappings().first()
        if row is None:
            from fastapi import HTTPException

            raise HTTPException(404, "Record not found")
        return dict(row)

    def log(self, action, cid=None):
        if cid:
            self.run("delete from graph_cache where collection_id=:id", id=cid)
            self.run("update collections set updated=:t where id=:id", t=now(), id=cid)
        self.run(
            "insert into activity(action,created,total) select :a,:t,count(*) from vectors",
            a=action,
            t=now(),
        )


@contextmanager
def store():
    with current.get().begin() as conn:
        yield Store(conn)


if __name__ == "__main__":
    migrate()
