// Prints the value for OWNER_PASSWORD_HASH. The password is read from the
// terminal without echo and never written anywhere.
import { stdin, stdout, stderr } from "node:process";
import { hashPassword } from "../src/auth/password.ts";

function readHidden(prompt) {
  return new Promise((resolve) => {
    stderr.write(prompt);
    let value = "";
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          if (stdin.isTTY) stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stderr.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") process.exit(130);
        if (ch === "\u007f") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const password = await readHidden("Password: ");
if (password.length < 12) {
  stderr.write("Use at least 12 characters.\n");
  process.exit(1);
}
if ((await readHidden("Again: ")) !== password) {
  stderr.write("The two did not match.\n");
  process.exit(1);
}
stdout.write(`${await hashPassword(password)}\n`);
