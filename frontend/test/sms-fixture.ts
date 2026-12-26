import { randomInt } from "node:crypto";
import { readFile, unlink } from "node:fs/promises";
import { join } from "node:path";
import { expect } from "@playwright/test";

export function testPhone() {
  return `+989${randomInt(1_000_000_000).toString().padStart(9, "0")}`;
}

function inbox(phone: string) {
  return join(".paylink-sms", "test", `0${phone.slice(3)}.txt`);
}

export async function readSms(phone: string) {
  let code = "";
  await expect.poll(async () => {
    code = await readFile(inbox(phone), "utf8").catch(() => "");
    return code;
  }).toMatch(/^\d{6}$/);
  await unlink(inbox(phone));
  return code;
}
