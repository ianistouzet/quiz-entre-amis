import { expect, type Page, test } from "@playwright/test";
import { deflateSync } from "node:zlib";

/** A tiny valid PNG (2×2, red), built in memory so no fixture file is needed. */
function pngFixture(): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b: Buffer) => {
    let c = 0xffffffff;
    for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(2, 0);
  ihdr.writeUInt32BE(2, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const row = Buffer.from([0, 255, 0, 0, 255, 0, 0]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(Buffer.concat([row, row]))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const saved = (page: Page) => expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toBeVisible();

test("build a quiz, reopen it from My quizzes, host it and see the result", async ({ page, browser }) => {
  await page.goto("/en/quiz/new");
  await expect(page).toHaveURL(/\/en\/quiz\/[0-9a-f-]{36}#key=/);
  const editUrl = page.url();
  await expect(page.getByRole("heading", { name: "Build your quiz" })).toBeVisible();

  // Starts with the 8 sample questions; replace them with one of our own.
  await expect(page.getByRole("region", { name: /^Question \d+$/ })).toHaveCount(8);
  for (let i = 8; i > 1; i--) await page.getByRole("button", { name: `Delete question ${i}` }).click();
  await page.getByLabel("Quiz name").fill("Office trivia");

  const q = page.getByRole("region", { name: "Question 1" });
  await q.getByRole("textbox", { name: "Question 1" }).fill("Best pizza topping?");
  await q.getByLabel("Answer A", { exact: true }).fill("Pineapple");
  await q.getByLabel("Answer B", { exact: true }).fill("Mushroom");
  await q.getByLabel("Answer C", { exact: true }).fill("Olive");
  await q.getByLabel("Answer D", { exact: true }).fill("Ham");
  await q.getByRole("button", { name: "Delete answer D" }).click();
  await q.getByLabel("Right answer: B").check();
  await q.getByLabel("Time").selectOption("10");

  // An empty answer blocks saving with a clear message.
  await q.getByRole("button", { name: "+ Add an answer" }).click();
  await expect(page.getByText("Question 1: fill in the question and all its answers")).toBeVisible();
  await q.getByRole("button", { name: "Delete answer D" }).click();

  // Image upload: resized in the browser, stored in Supabase Storage.
  await q.locator('input[type="file"]').setInputFiles({ name: "pizza.png", mimeType: "image/png", buffer: pngFixture() });
  await expect(q.getByRole("button", { name: "Remove image" })).toBeVisible();
  await expect(q.locator("img")).toHaveJSProperty("complete", true);
  expect(await q.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await saved(page);

  // Everything was saved: a fresh load of the edit link shows it.
  await page.reload();
  await expect(page.getByLabel("Quiz name")).toHaveValue("Office trivia");
  await expect(page.getByRole("region", { name: /^Question \d+$/ })).toHaveCount(1);
  const reloaded = page.getByRole("region", { name: "Question 1" });
  await expect(reloaded.getByLabel("Answer C", { exact: true })).toHaveValue("Olive");
  await expect(reloaded.getByLabel("Right answer: B")).toBeChecked();
  await expect(reloaded.getByLabel("Time")).toHaveValue("10");
  await expect(reloaded.locator("img")).toBeVisible();

  // My quizzes lists it, and opens it again.
  await page.goto("/en/quizzes");
  await page.getByRole("listitem").filter({ hasText: "Office trivia" }).getByRole("link", { name: "Open" }).click();
  await expect(page.getByLabel("Quiz name")).toHaveValue("Office trivia");

  // A wrong key is refused.
  const other = await browser.newPage();
  await other.goto(editUrl.replace(/#key=.*/, "#key=wrongwrongwrongwrongwrong"));
  await expect(other.getByText("This edit link isn't valid.")).toBeVisible();
  await other.close();

  // Host it with one player, finish, and the result shows under Past games.
  await expect(page.getByText("No finished games yet.")).toBeVisible();
  await page.getByRole("button", { name: "Host a game" }).click();
  const pin = (await page.getByTestId("pin").textContent())!.trim();
  await expect(page.getByRole("img", { name: /play/ })).toBeVisible();

  const player = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await player.goto(`/en/play/${pin}`);
  await player.getByLabel("Your nickname").fill("Sam");
  await player.getByRole("button", { name: "Let's go" }).click();
  await expect(player.getByText("You're in!")).toBeVisible();

  await page.getByRole("button", { name: "Start the quiz" }).click();
  await expect(page.getByRole("img", { name: "Question illustration" })).toBeVisible();
  await player.getByRole("button", { name: /Mushroom/ }).click();
  await expect(player.getByText("Well done!")).toBeVisible();
  await page.getByRole("button", { name: "Leaderboard" }).click();
  await page.getByRole("button", { name: "See the podium" }).click();
  await expect(page.getByRole("heading", { name: "Final podium" })).toBeVisible();

  await page.goto(editUrl);
  await page.reload(); // same URL with only the fragment changed needs a real load
  const pastGames = page.getByRole("region", { name: "Past games" });
  await expect(pastGames.getByText(/Sam · \d+ pts/)).toBeVisible();
  await expect(pastGames.getByText("1 player(s)")).toBeVisible();
});

test("removing a quiz from My quizzes only forgets it in this browser", async ({ page }) => {
  await page.goto("/fr/quiz/new");
  await expect(page).toHaveURL(/#key=/);
  const editUrl = page.url();
  await page.goto("/fr/quizzes");
  const item = page.getByRole("listitem").filter({ hasText: "Quiz sans titre" }).first();
  await item.getByRole("button", { name: /Retirer/ }).click();
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await page.goto(editUrl);
  await expect(page.getByRole("heading", { name: "Prépare ton quiz" })).toBeVisible();
});
