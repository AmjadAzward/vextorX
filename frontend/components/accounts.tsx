import { useState } from "react";
// A discoverable passkey's PRF output is the bearer key for a separate workspace.
async function signIn(name?: string) {
  const challenge = () => crypto.getRandomValues(new Uint8Array(32));
  const extensions = {
    prf: { eval: { first: new TextEncoder().encode("VectorX workspace v1") } },
  } as AuthenticationExtensionsClientInputs;
  let allowCredentials: PublicKeyCredentialDescriptor[] = [];
  if (name) {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: challenge(),
        rp: { name: "VectorX" },
        user: { id: challenge(), name, displayName: name },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
        extensions,
      },
    })) as PublicKeyCredential | null;
    if (!credential) throw Error("No passkey created.");
    allowCredentials = [{ type: "public-key", id: credential.rawId }];
  }
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge: challenge(),
      allowCredentials,
      userVerification: "required",
      extensions,
    },
  })) as PublicKeyCredential | null;
  const ext = credential?.getClientExtensionResults() as
    { prf?: { results?: { first: ArrayBuffer } } } | undefined;
  const bytes = ext?.prf?.results?.first;
  if (bytes?.byteLength !== 32)
    throw Error(
      "This passkey does not support PRF. Your current workspace is unchanged.",
    );
  sessionStorage.setItem(
    "passkey",
    Array.from(new Uint8Array(bytes), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join(""),
  );
  sessionStorage.removeItem("collection");
  location.reload();
}
export function Accounts() {
  const [error, report] = useState("");
  const active = !!sessionStorage.getItem("passkey");
  return (
    <details open={active}>
      <summary>Passkey accounts</summary>
      {active ? (
        <>
          <p>
            Signed in for this tab. Your original browser workspace is still
            available.
          </p>
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem("passkey");
              sessionStorage.removeItem("collection");
              location.reload();
            }}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          <p>
            Create a separate workspace or reopen one with a PRF-compatible
            passkey. Keep a backup of your workspace key.
          </p>
          <button
            type="button"
            onClick={() => signIn().catch((e) => report(String(e)))}
          >
            Sign in with a passkey
          </button>
          <button
            type="button"
            onClick={() => {
              const name = prompt("Name your new passkey account")?.trim();
              if (name) signIn(name).catch((e) => report(String(e)));
            }}
          >
            Create passkey account
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
