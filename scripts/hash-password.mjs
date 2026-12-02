// Prints the value for OWNER_PASSWORD_HASH. The password is never written
// anywhere.
//
//   node scripts/hash-password.mjs                 prompt twice, print the hash
//   node scripts/hash-password.mjs --check <hash>  prompt once, say whether it matches
//
// With a password piped in on stdin there are no prompts, which is what lets
// the shell's own `read -s` do the asking.
import { stdin, stdout, stderr, argv, exit } from "node:process";
import { hashPassword, verifyPassword } from "../src/auth/password.ts";

function readHidden(prompt) {
  return new Promise((resolve) => {
    // Raw mode first: anything typed before it is on would be echoed.
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stderr.write(prompt);
    let value = "";
    const finish = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
      stderr.write("\n");
      resolve(value);
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") return finish();
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          stderr.write("\n");
          exit(130);
        }
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
    stdin.resume();
  });
}

async function readPiped() {
  let value = "";
  stdin.setEncoding("utf8");
  for await (const chunk of stdin) value += chunk;
  return value.replace(/\r?\n$/, "");
}

const fail = (message) => {
  stderr.write(`${message}\n`);
  exit(1);
};

const checkAt = argv.indexOf("--check");
const interactive = stdin.isTTY === true;

if (checkAt !== -1) {
  const hash = argv[checkAt + 1];
  if (!hash) fail("Usage: hash-password --check <hash>");
  const password = interactive ? await readHidden("Password: ") : await readPiped();
  const ok = await verifyPassword(password, hash);
  stdout.write(ok ? "match\n" : "NO MATCH\n");
  exit(ok ? 0 : 1);
}

const password = interactive ? await readHidden("Password: ") : await readPiped();
if (password.length < 12) fail("Use at least 12 characters.");
if (interactive && (await readHidden("Again: ")) !== password) fail("The two did not match.");
stdout.write(`${await hashPassword(password)}\n`);
