import { expect } from "@playwright/test";
import { test } from "@umbraco/playwright-testhelpers";
import { CspTestHelpers, EntityActions } from "./helpers";
import { CspConstants } from "../src/constants";

test.beforeEach(async ({ umbracoUi }) => {
	const csp = new CspTestHelpers(umbracoUi);
	await csp.goToSection();
});

test.describe("CSP Manager Section & Dashboard", () => {
	test("Can access CSP Manager Section", async ({ umbracoUi }) => {
		const csp = new CspTestHelpers(umbracoUi);

		await expect(csp.dashboard()).toBeVisible();
		await expect(umbracoUi.page.locator('uui-box[headline="CSP Manager"]')).toBeVisible();
	});

	// The key explains every icon, sign and fading the tree under Frontend uses.
	test("The dashboard has a key to the tree", async ({ umbracoUi }) => {
		const csp = new CspTestHelpers(umbracoUi);
		const key = csp.dashboard().locator('[data-mark="csp-tree-key"]');

		await expect(key).toContainText("Reading the tree");
		for (const mark of ["content", "culture", "faded", "not-in-use", "complete", "extend", "node-only", "inactive"]) {
			await expect(key.locator(`[data-mark="csp-tree-key-${mark}"] umb-icon`)).toBeVisible();
		}
		await expect(key).toContainText("Inherit and add: adds sources to the policy the content inherits.");
	});

	// The dashboard links are the only way into a workspace that isn't the tree, so check they still
	// land on the right policy when the workspace routes change.
	for (const { button, policy } of [
		{ button: "Configure Front-end CSP", policy: CspConstants.policyTypes.frontend },
		{ button: "Configure Back-office CSP", policy: CspConstants.policyTypes.backoffice },
	]) {
		test(`${button} opens the ${policy.label} policy`, async ({ umbracoUi }) => {
			const csp = new CspTestHelpers(umbracoUi);

			await csp.dashboard().getByRole("link", { name: button }).or(csp.dashboard().getByRole("button", { name: button })).first().click();

			await expect(umbracoUi.page).toHaveURL(new RegExp(`/workspace/csp-policy/edit/${policy.value}$`));
			await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${policy.label} CSP Management`);
		});
	}

	// The cards have texts of different lengths: the buttons line up on the bottom edge all the same.
	test("The buttons of the cards sit on one line at the bottom", async ({ umbracoUi }) => {
		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.page.setViewportSize({ width: 1600, height: 900 });

		const buttons = csp.dashboard().locator("uui-card uui-button");
		await expect(buttons).toHaveCount(3);
		const boxes = await buttons.evaluateAll((elements) =>
			elements.map((element) => {
				const button = element.getBoundingClientRect();
				const card = element.closest("uui-card")!.getBoundingClientRect();
				return { top: button.top, bottom: button.bottom, cardBottom: card.bottom };
			}),
		);

		// One row of cards, one line of buttons, each the same distance from the bottom of its card.
		expect(new Set(boxes.map((box) => Math.round(box.cardBottom))).size).toBe(1);
		expect(new Set(boxes.map((box) => Math.round(box.bottom))).size).toBe(1);
		for (const box of boxes) {
			expect(box.cardBottom - box.bottom).toBeLessThan(40);
		}
	});

	test("Add Node Policy opens the content picker", async ({ umbracoUi }) => {
		const csp = new CspTestHelpers(umbracoUi);

		await csp.dashboard().getByRole("button", { name: EntityActions.addNodePolicy, exact: true }).click();

		await expect(csp.addNodePolicyModal().locator("umb-body-layout")).toBeVisible();
		await csp.addNodePolicyModal().getByRole("button", { name: "Cancel" }).click();
		await expect(csp.addNodePolicyModal()).toHaveCount(0);
	});
});
