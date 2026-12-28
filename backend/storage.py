import os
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
"""
]


def migrate():
    with db.begin() as conn:
        version = conn.exec_driver_sql("pragma user_version").scalar()
        for i, script in enumerate(migrations[version:], version + 1):
            for sql in script.split(";"):
                conn.exec_driver_sql(sql)
            conn.exec_driver_sql(f"pragma user_version={i}")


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
            self.run("update collections set updated=:t where id=:id", t=now(), id=cid)
        self.run(
            "insert into activity(action,created,total) select :a,:t,count(*) from vectors",
            a=action,
            t=now(),
        )


@contextmanager
def store():
    with db.begin() as conn:
        yield Store(conn)


if __name__ == "__main__":
    migrate()
