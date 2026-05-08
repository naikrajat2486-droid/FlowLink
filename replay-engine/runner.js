const path = require("path");
const { chromium } = require("playwright");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runScript(actions) {
  // Persistent profile keeps login sessions (useful for sites like LinkedIn).
  const userDataDir = path.join(__dirname, ".tasklink-profile");
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
  });
  const page = context.pages()[0] || (await context.newPage());

  console.log(`[TaskLink] Starting replay with ${actions.length} actions`);

  for (let i = 0; i < actions.length; i += 1) {
    const action = actions[i];
    console.log(`[TaskLink] Step ${i + 1}/${actions.length}: ${JSON.stringify(action)}`);

    try {
      if (action.type === "navigate" && action.url) {
        await page.goto(action.url, { waitUntil: "domcontentloaded", timeout: 30000 });
      } else if (action.type === "click" && action.selector) {
        try {
          await page.click(action.selector, { timeout: 4000 });
        } catch (_error) {
          await page.locator(action.selector).first().click({ timeout: 4000 });
        }
      } else if (action.type === "input" && action.selector) {
        await page.fill(action.selector, action.value || "", { timeout: 4000 });
      } else if (action.type === "submit" && action.selector) {
        await page.locator(action.selector).first().evaluate((form) => form.submit());
      } else {
        console.warn("[TaskLink] Skipping unsupported action:", action.type);
      }
    } catch (error) {
      console.error(`[TaskLink] Step failed: ${error.message}`);
    }

    await sleep(500);
  }

  console.log("[TaskLink] Replay finished.");
}

async function main() {
  try {
    const raw = process.env.TASKLINK_SCRIPT;
    if (!raw) {
      throw new Error("TASKLINK_SCRIPT env variable is missing");
    }

    const actions = JSON.parse(raw);
    if (!Array.isArray(actions)) {
      throw new Error("TASKLINK_SCRIPT must be a JSON array of actions");
    }

    await runScript(actions);
  } catch (error) {
    console.error("[TaskLink] Runner failed:", error.message);
    process.exit(1);
  }
}

main();
