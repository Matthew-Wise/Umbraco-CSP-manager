import { expect, type Page } from "@playwright/test";
import { test } from "@umbraco/playwright-testhelpers";
import {
	CspApiHelpers,
	CspDefinitionBuilder,
	CspTestHelpers,
	EntityActions,
	TestCultures,
	TestHostnames,
	TestNodes,
	TestPages,
	TestPaths,
	WorkspaceTabs,
} from "./helpers";
import { CspConstants } from "../src/constants";

const baseUrl = process.env.URL ?? "https://localhost:44370";

// Every test starts with no node policies and a disabled frontend policy.
// The API calls authenticate with the backoffice cookies, which are refreshed once the backoffice
// has loaded, so open the section first.
test.beforeEach(async ({ page, umbracoUi }) => {
	await new CspTestHelpers(umbracoUi).goToSection();

	const api = new CspApiHelpers(page.request);
	await api.deleteAllNodePolicies();
	await api.resetDefinition("frontend");
});

test.afterEach(async ({ page }) => {
	const api = new CspApiHelpers(page.request);
	await api.deleteAllNodePolicies();
	await api.resetDefinition("frontend");
});

// The sites: the content nodes with a hostname (seeded by uSync). Pages without one are in TestPages.
async function contentKeyOf(api: CspApiHelpers, name: string): Promise<string> {
	const node = (await api.getNodes()).find((n) => n.contentName === name);
	expect(node, `test site node ${name} with a hostname (seeded by uSync)`).toBeDefined();
	return node!.contentKey;
}

const headerOn = async (page: Page, path: string) =>
	(await page.request.get(`${baseUrl}${path}/`, { ignoreHTTPSErrors: true })).headers()["content-security-policy"];

// The workspace routes (src/paths.ts, which needs the backoffice's modules, so not imported here).
const workspaceUrl = `${baseUrl}/umbraco/section/csp-manager/workspace/csp-policy`;
const editUrl = (id: string) => `${workspaceUrl}/edit/${id}`;
const createUrl = (contentKey: string, culture: string = CspConstants.nodePolicy.allCulturesSegment, inheritance = "Replace") =>
	`${workspaceUrl}/create/${contentKey}/${culture}/${inheritance}`;

// Whether a tree item is faded, and whether it is signed as switched off. Both are on the tree item
// element that hosts the menu item.
const treeItemState = (csp: CspTestHelpers, label: string) =>
	csp.treeItemByLabel(label).first().evaluate((menuItem) => {
		const host = (menuItem.getRootNode() as ShadowRoot).host as HTMLElement & { item?: { flags?: Array<{ alias: string }> } };
		return {
			muted: host.hasAttribute("muted"),
			switchedOff: (host.item?.flags ?? []).some((flag) => flag.alias.endsWith(".NodePolicy.Inactive")),
		};
	});

const frontendWith = (source: string) =>
	CspDefinitionBuilder.frontend().enabled().withSource(source, ["default-src"]).build();

test.describe("Node policies: tree and add action", () => {
	test("Add Node Policy is offered on Frontend only", async ({ umbracoUi }) => {
		const csp = new CspTestHelpers(umbracoUi);

		// Add Node Policy outweighs Import, so it's Frontend's inline action: visible on hover
		// without opening the "View actions for" dropdown.
		const frontendLabel = CspConstants.policyTypes.frontend.label;
		const frontend = csp.treeItemByLabel(frontendLabel);
		await frontend.hover();
		await expect(frontend.getByRole("button", { name: EntityActions.addNodePolicy, exact: true }).first()).toBeVisible();

		const modal = await csp.openAddNodePolicyModal();
		await modal.getByRole("button", { name: "Cancel" }).click();
		await expect(csp.addNodePolicyModal()).toHaveCount(0);

		// Back Office's only action is Import, so Umbraco renders it inline with no "View actions for"
		// dropdown. Waiting for Import proves the actions have rendered; a second action (such as Add
		// Node Policy) would add the dropdown.
		const backOfficeLabel = CspConstants.policyTypes.backoffice.label;
		const backOffice = csp.treeItemByLabel(backOfficeLabel);
		await backOffice.hover();
		await expect(backOffice.getByRole("button", { name: EntityActions.import, exact: true })).toBeVisible();
		await expect(backOffice.getByRole("button", { name: `View actions for '${backOfficeLabel}'` })).toHaveCount(0);
		await expect(backOffice.getByRole("button", { name: EntityActions.addNodePolicy })).toHaveCount(0);
	});

	test("The modal offers the sites with their hostnames, and one policy per content and culture", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const existing = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee)).build(),
		);
		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.reloadPage();

		const modal = await csp.openAddNodePolicyModal();
		const continueButton = modal.locator('[data-mark="csp-add-node-policy-continue"]');
		await expect(continueButton).toHaveAttribute("disabled");

		// Each site is one entry listing its hostnames: the multilingual coffee site has one per culture.
		for (const [site, hostnames] of [
			[TestNodes.coffee, TestHostnames.coffee],
			[TestNodes.events, TestHostnames.events],
		] as const) {
			const entry = modal.locator(`uui-ref-node[name="${site}"]`);
			await expect(entry).toBeVisible();
			for (const hostname of hostnames) {
				await expect(entry).toHaveAttribute("detail", new RegExp(hostname));
			}
		}

		// The coffee site already has a policy for all cultures: it can't get a second one, but it
		// can get one for a single culture.
		await modal.locator(`uui-ref-node[name="${TestNodes.coffee}"]`).click();
		const exists = modal.locator('[data-mark="csp-node-policy-exists"]');
		await expect(exists).toContainText("already has a policy for All cultures");
		await expect(continueButton).toHaveAttribute("disabled");

		await csp.addNodePolicyCulture().selectOption(TestCultures.da);
		await expect(exists).toHaveCount(0);
		await expect(continueButton).not.toHaveAttribute("disabled");

		// Back to all cultures: the existing policy is one click away.
		await csp.addNodePolicyCulture().selectOption({ label: "All cultures" });
		await exists.getByRole("button", { name: "Open that policy" }).click();
		await expect(umbracoUi.page).toHaveURL(new RegExp(`/edit/${existing.id}`));
		await expect(csp.addNodePolicyModal()).toHaveCount(0);
	});
});

test.describe("Node policies: create, edit, delete", () => {
	test("Creating from the tree opens a draft that is only saved on Save", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const csp = new CspTestHelpers(umbracoUi);

		await csp.createDraftForSite(TestNodes.events);

		// A draft: the create route and nothing persisted yet.
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${TestNodes.events} CSP Management`);
		// What the policy is for, its hostnames and the link to the content node; no orphan notice.
		const nodeInfo = umbracoUi.page.locator('[data-mark="csp-node-info"]');
		await expect(nodeInfo).toHaveAttribute("headline", "Linked content");
		await expect(nodeInfo.locator('[data-mark="csp-node-culture"]')).toHaveText("All cultures");
		await expect(nodeInfo.locator('[data-mark="csp-node-inheritance"]')).toHaveText("Complete policy");
		await expect(nodeInfo.locator('[data-mark="csp-node-applies-to"]')).toHaveText("This content and the pages below it");
		await expect(nodeInfo.locator('[data-mark="csp-node-hostnames"] li')).toHaveText([...TestHostnames.events]);
		await expect(nodeInfo.getByRole("link", { name: "Open content item" })).toBeVisible();
		await expect(nodeInfo.locator('[data-mark="csp-node-orphaned"]')).toHaveCount(0);
		expect(await api.getNodePolicies()).toHaveLength(0);

		await csp.save();

		// Saved: the server assigned the id, the route switched to edit, the tree shows the child.
		await expect(umbracoUi.page).toHaveURL(/\/workspace\/csp-policy\/edit\/[0-9a-f-]{36}/);
		const policies = await api.getNodePolicies();
		expect(policies).toHaveLength(1);
		expect(policies[0].contentName).toBe(TestNodes.events);
		expect(umbracoUi.page.url()).toContain(policies[0].id);
		await csp.expandTreeItem(CspConstants.policyTypes.frontend.label);
		// A copy of the (disabled) Frontend policy, but switched on: creating it means it should apply.
		await expect(csp.treeItemByLabel(TestNodes.events)).toBeVisible();
		expect(policies[0].enabled).toBe(true);
	});

	// A complete policy must not change what the content gets until it is edited: it starts from
	// the policy the content gets today, which can be one further up the tree, not the Frontend one.
	test("A complete policy starts as a copy of what the content gets today", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee))
				.enabled()
				.reportOnly()
				.withSource("site.example.com", ["default-src"])
				.build(),
		);
		const csp = new CspTestHelpers(umbracoUi);

		// The Journal is below the coffee site.
		await umbracoUi.page.goto(createUrl(TestPages.journal.contentKey));
		await expect(csp.workspace().getByLabel("CSP Source")).toHaveValue("site.example.com");
		await csp.save();
		await expect(umbracoUi.page).toHaveURL(/\/workspace\/csp-policy\/edit\/[0-9a-f-]{36}/);

		const created = (await api.getNodePolicies()).find((p) => p.contentName === TestPages.journal.name)!;
		const saved = await api.getDefinitionById(created.id);
		expect(saved.reportOnly).toBe(true);
		expect(saved.sources.map((s) => s.source)).toEqual(["site.example.com"]);
	});

	// Any page can have a policy, not only the sites, and for one culture. An inherit-and-add
	// policy holds only the extra sources: the page keeps the policy it inherits.
	// The tree under Frontend mirrors the Content tree, pruned to the branches that hold a policy.
	test("Node policies sit where their content sits in the Content tree", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const coffeeKey = await contentKeyOf(api, TestNodes.coffee);
		await api.createNodePolicy(CspDefinitionBuilder.nodePolicy(coffeeKey).enabled().build());
		await api.createNodePolicy(CspDefinitionBuilder.nodePolicy(coffeeKey, TestCultures.da).enabled().build());
		await api.createNodePolicy(CspDefinitionBuilder.nodePolicy(TestPages.v60Article.contentKey).extending().enabled().build());
		await umbracoUi.page.reload();
		const csp = new CspTestHelpers(umbracoUi);

		await csp.expandTreeItem(CspConstants.policyTypes.frontend.label);
		await csp.expandTreeItem(TestNodes.coffee);
		const coffee = csp.treeItemByLabel(TestNodes.coffee);
		// The culture policy first, then the content below the site. Our Coffee has no policy below it, so it isn't there.
		await expect(coffee.locator(`uui-menu-item[label="${TestCultures.da}"]`)).toBeVisible();
		await expect(coffee.locator(`uui-menu-item[label="${TestPages.journal.name}"]`)).toBeVisible();
		await expect(coffee.locator(`uui-menu-item[label="${TestPages.ourCoffee.name}"]`)).toHaveCount(0);
		const labels = await coffee.locator("uui-menu-item").evaluateAll((items) => items.map((i) => i.getAttribute("label")));
		expect(labels.indexOf(TestCultures.da)).toBeLessThan(labels.indexOf(TestPages.journal.name));

		// The Journal has no policy of its own: it is only the way to the article's policy, so it is faded.
		expect(await treeItemState(csp, TestPages.journal.name)).toEqual({ muted: true, switchedOff: false });
		expect(await treeItemState(csp, TestNodes.coffee)).toEqual({ muted: false, switchedOff: false });
		await csp.expandTreeItem(TestPages.journal.name);
		await expect(csp.treeItemByLabel(TestPages.journal.name).locator(`uui-menu-item[label="${TestPages.v60Article.name}"]`)).toBeVisible();

		// Clicking it opens nothing; its action adds a policy for it, with the Journal already chosen.
		await csp.treeItemByLabel(TestPages.journal.name).getByRole("button", { name: TestPages.journal.name, exact: true }).first().click();
		await expect(umbracoUi.page).not.toHaveURL(/\/workspace\//);
		await csp.treeItemByLabel(TestPages.journal.name).getByRole("button", { name: TestPages.journal.name, exact: true }).first().hover();
		await csp.treeItemByLabel(TestPages.journal.name).getByRole("button", { name: EntityActions.addNodePolicy, exact: true }).first().click();
		await expect(csp.addNodePolicyModal().locator('[data-mark="csp-node-picker"]')).toContainText(TestPages.journal.name);
		await csp.continueToDraft();
		await expect(umbracoUi.page).toHaveURL(new RegExp(`/create/${TestPages.journal.contentKey}/`));
	});

	test("A page picked from the content tree gets an inherit-and-add policy for one culture", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		const csp = new CspTestHelpers(umbracoUi);
		const journal = TestPages.journal;

		const modal = await csp.openAddNodePolicyModal();
		await modal.locator('[data-mark="csp-node-picker"]').getByRole("button", { name: "Choose" }).click();
		const picker = umbracoUi.page.locator("umb-tree-picker-modal");
		await picker.getByRole("button", { name: `Expand child items for ${TestNodes.coffee}` }).click();
		await picker.locator(`uui-menu-item[label="${journal.name}"]`).click();
		await picker.getByRole("button", { name: "Choose" }).click();
		await csp.continueToDraft({ culture: TestCultures.da, extending: true });

		await expect(umbracoUi.page).toHaveURL(new RegExp(`/create/${journal.contentKey}/${TestCultures.da}/Extend`));
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${journal.name} (${TestCultures.da}) CSP Management`);
		const nodeInfo = umbracoUi.page.locator('[data-mark="csp-node-info"]');
		await expect(nodeInfo.locator('[data-mark="csp-node-culture"]')).toHaveText(TestCultures.da);
		await expect(nodeInfo.locator('[data-mark="csp-node-inheritance"]')).toHaveText("Inherit and add");
		// The page has no hostname of its own.
		await expect(nodeInfo.locator('[data-mark="csp-node-hostnames"]')).toHaveCount(0);
		// Only extra sources: nothing copied, and no settings that belong to the inherited policy.
		await expect(umbracoUi.page.locator('[data-mark="csp-sources-intro"]')).toContainText("Only the extra sources");
		await expect(csp.workspace().getByLabel("CSP Source")).toHaveCount(0);
		await expect(csp.workspace().locator('uui-box[headline="Directives"]')).toHaveCount(0);

		await csp.workspace().getByRole("button", { name: "Add Source", exact: true }).click();
		await csp.workspace().getByLabel("CSP Source").last().fill("extra.example.com");
		await csp.workspace().locator('uui-checkbox[label="default-src"]').last().click();

		// Evaluate checks what the page gets from the saved policies, and says the new source isn't in it yet.
		await csp.workspaceTab(WorkspaceTabs.evaluate).click();
		await expect(umbracoUi.page.locator('[data-mark="csp-evaluates-effective"]')).toBeVisible();
		await expect(umbracoUi.page.locator('[data-mark="csp-evaluate-unsaved"]')).toContainText("not saved yet");

		// The policy type is chosen when the policy is created; what it applies to can still change.
		await csp.workspaceTab(WorkspaceTabs.settings).click();
		await expect(umbracoUi.page.locator('[data-mark="csp-extend-settings-info"]')).toBeVisible();
		await expect(csp.workspace().locator('uui-toggle[label="Report Only Mode"]')).toHaveCount(0);
		await expect(csp.workspace().locator('[data-mark="csp-applies-to"]')).toBeVisible();
		await expect(csp.workspace().locator('[data-mark="csp-inheritance"]')).toHaveCount(0);

		await csp.save();
		await expect(umbracoUi.page).toHaveURL(/\/workspace\/csp-policy\/edit\/[0-9a-f-]{36}/);
		// The tree opens down to the new policy: the culture below its page, below the site, both greyed
		// as they have no policy of their own.
		const journalItem = csp.treeItemByLabel(TestNodes.coffee).locator(`uui-menu-item[label="${journal.name}"]`);
		await expect(journalItem.locator(`uui-menu-item[label="${TestCultures.da}"]`)).toBeVisible();

		// The page, in that culture: the inherited policy and the extra source.
		const onPage = await headerOn(page, journal.paths.da);
		expect(onPage).toContain("global.example.com");
		expect(onPage).toContain("extra.example.com");
		// The same page in the other culture, and the page next to it, are untouched.
		for (const path of [journal.paths.en, TestPages.ourCoffee.paths.da]) {
			const header = await headerOn(page, path);
			expect(header, path).toContain("global.example.com");
			expect(header, path).not.toContain("extra.example.com");
		}
	});

	test("Editing a node policy changes the header on that node only", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		const policy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.events))
				.enabled()
				.withSource("'self'", ["default-src"])
				.build(),
		);
		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.reloadPage();

		// Open it from the tree (child of Frontend) and add a source through the UI.
		await csp.expandTreeItem(CspConstants.policyTypes.frontend.label);
		await csp.treeItemByLabel(TestNodes.events).click();
		await expect(umbracoUi.page).toHaveURL(new RegExp(policy.id));
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${TestNodes.events} CSP Management`);

		await csp.workspace().getByRole("button", { name: "Add Source", exact: true }).click();
		const newSource = csp.workspace().getByLabel("CSP Source").last();
		await newSource.fill("node-only.example.com");
		await csp.workspace().locator('uui-checkbox[label="script-src"]').last().click();
		await csp.saveAndExpectSaved();

		// The events site gets its own policy; the coffee site keeps the Frontend policy.
		const onNode = await headerOn(page, TestPaths.events);
		const elsewhere = await headerOn(page, TestPaths.coffeeEn);
		expect(onNode).toContain("node-only.example.com");
		expect(onNode).not.toContain("global.example.com");
		expect(elsewhere).toContain("global.example.com");
		expect(elsewhere).not.toContain("node-only.example.com");
	});

	// The reason policies belong to nodes: a multilingual site has a hostname per culture, and they
	// must all get the same policy without one policy per hostname.
	test("A node's policy applies to every one of its hostnames", async ({ page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee))
				.enabled()
				.withSource("site.example.com", ["default-src"])
				.build(),
		);

		// Both hostnames of the site, and a page below it without a policy of its own.
		for (const path of [TestPaths.coffeeEn, TestPaths.coffeeDa, TestPages.v60Article.paths.da]) {
			const header = await headerOn(page, path);
			expect(header, path).toContain("site.example.com");
			expect(header, path).not.toContain("global.example.com");
		}
		// The other site has no policy, so it keeps the Frontend policy.
		const eventsHeader = await headerOn(page, TestPaths.events);
		expect(eventsHeader).toContain("global.example.com");
		expect(eventsHeader).not.toContain("site.example.com");
	});

	test("A policy for one culture wins over the all-cultures policy, on that culture only", async ({ page }) => {
		const api = new CspApiHelpers(page.request);
		const coffee = await contentKeyOf(api, TestNodes.coffee);
		await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(coffee).enabled().withSource("site.example.com", ["default-src"]).build(),
		);
		await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(coffee, TestCultures.da)
				.enabled()
				.withSource("da.example.com", ["default-src"])
				.build(),
		);

		const danish = await headerOn(page, TestPaths.coffeeDa);
		expect(danish).toContain("da.example.com");
		expect(danish).not.toContain("site.example.com");
		const english = await headerOn(page, TestPaths.coffeeEn);
		expect(english).toContain("site.example.com");
		expect(english).not.toContain("da.example.com");
	});

	test("A policy for this content only doesn't reach the pages below it", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		const policy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(TestPages.journal.contentKey)
				.enabled()
				.withSource("section.example.com", ["default-src"])
				.build(),
		);
		const below = TestPages.v60Article.paths.en;
		expect(await headerOn(page, below)).toContain("section.example.com");

		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.page.goto(editUrl(policy.id));
		await csp.workspaceTab(WorkspaceTabs.settings).click();
		const summary = csp.workspace().locator('[data-mark="csp-status-summary"]');
		await expect(summary).toHaveText(`This policy applies to ${TestPages.journal.name} and the pages below it.`);
		await csp.workspace().locator('[data-mark="csp-applies-to"] uui-radio[value="NodeOnly"]').click();
		await expect(summary).toHaveText(`This policy applies to ${TestPages.journal.name}.`);
		await csp.saveAndExpectSaved();

		expect(await headerOn(page, TestPages.journal.paths.en)).toContain("section.example.com");
		const belowAfter = await headerOn(page, below);
		expect(belowAfter).toContain("global.example.com");
		expect(belowAfter).not.toContain("section.example.com");
	});

	test("Deleting a node policy asks for confirmation and falls back to Frontend", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		const policy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee))
				.enabled()
				.withSource("domain-only.example.com", ["default-src"])
				.build(),
		);
		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.goToBackOffice();
		await umbracoUi.page.goto(editUrl(policy.id));
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${TestNodes.coffee} CSP Management`);

		// Delete is in the tree menu of the policy, as it is for content, not on the workspace footer.
		await expect(csp.workspace().locator('[slot="actions"] uui-button')).toHaveText(["Save"]);

		// Cancelling the confirmation keeps the policy.
		let confirm = await csp.deleteNodePolicyFromTree(TestNodes.coffee);
		await confirm.getByRole("button", { name: "Cancel" }).click();
		expect(await api.getNodePolicies()).toHaveLength(1);

		confirm = await csp.deleteNodePolicyFromTree(TestNodes.coffee);
		await confirm.getByRole("button", { name: "Delete", exact: true }).click();

		// The workspace showed the deleted policy, so it moves to the Frontend policy.
		await expect(umbracoUi.page).toHaveURL(new RegExp(CspConstants.policyTypes.frontend.value));
		await expect(umbracoUi.page.locator("uui-toast-notification").filter({ hasText: "Policy deleted" })).toBeVisible();
		expect(await api.getNodePolicies()).toHaveLength(0);
		await expect(csp.treeItemByLabel(TestNodes.coffee)).toHaveCount(0);

		expect(await headerOn(page, TestPaths.coffeeEn)).toContain("global.example.com");
	});

	// An inherit-and-add policy only holds its extra sources. The ones it inherits are shown below
	// them, locked, and stay there whatever the policy itself lists.
	test("An inherit-and-add policy shows the sources it inherits, locked", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		// The same source as the Frontend policy has, and one of its own.
		const coffeePolicy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee))
				.enabled()
				.extending()
				.withSource("global.example.com", ["default-src"])
				.withSource("site.example.com", ["default-src", "img-src"])
				.build(),
		);
		const csp = new CspTestHelpers(umbracoUi);
		const inherited = umbracoUi.page.locator('[data-mark="csp-inherited-sources"]');
		const inheritedSources = inherited.locator('[data-mark="csp-inherited-source"]');
		const from = inherited.locator('[data-mark="csp-inherited-from"]');

		await umbracoUi.page.goto(editUrl(coffeePolicy.id));
		await expect(inherited).toHaveAttribute("headline", "Inherited sources");
		await expect(from).toContainText("The Frontend policy");
		await expect(from.locator("uui-button")).toHaveAttribute("href", new RegExp(CspConstants.policyTypes.frontend.value));
		await expect(inheritedSources.locator("h4")).toHaveText(["global.example.com"]);
		await expect(inheritedSources.locator(".source-summary")).toHaveText(["default-src"]);
		// Locked: nothing to edit, copy or delete in an inherited row.
		await expect(inheritedSources.locator("uui-button, uui-input, uui-checkbox")).toHaveCount(0);
		// The test site has two languages and this policy is for all of them.
		await expect(inherited.locator('[data-mark="csp-inherited-default-language"]')).toBeVisible();

		// Removing the policy's own copy of the source leaves the inherited one where it is.
		await csp.workspace().getByRole("button", { name: "Delete", exact: true }).first().click();
		await umbracoUi.page.locator("umb-confirm-modal").getByRole("button", { name: "Delete", exact: true }).click();
		await expect(csp.workspace().locator(".source-item:not([data-mark]) h4")).toHaveText(["site.example.com"]);
		await expect(inheritedSources.locator("h4")).toHaveText(["global.example.com"]);

		// A draft below it, not saved yet: it inherits the site's policy on top of the Frontend one.
		await umbracoUi.page.goto(createUrl(TestPages.journal.contentKey, undefined, "Extend"));
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${TestPages.journal.name} CSP Management`);
		await expect(from).toContainText(`The policy of ${TestNodes.coffee}, added to the policy it inherits`);
		await expect(from.locator("uui-button")).toHaveCount(0);
		await expect(inheritedSources.locator("h4")).toHaveText(["global.example.com", "site.example.com"]);
		// img-src is new with the site's policy, so it starts from what default-src allowed.
		await expect(inheritedSources.locator(".source-summary")).toHaveText(["default-src, img-src", "default-src, img-src"]);

		// A complete policy inherits nothing.
		await umbracoUi.page.goto(editUrl(CspConstants.policyTypes.frontend.value));
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", "Frontend CSP Management");
		await expect(inherited).toHaveCount(0);
	});

	// The two global policies can't be deleted, so their tree menus don't offer it.
	test("Frontend and Back Office have no Delete in their tree menu", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.createNodePolicy(CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee)).enabled().build());
		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.reloadPage();

		const menuOf = async (label: string) => {
			const item = csp.treeItemByLabel(label);
			await item.hover();
			await item.getByRole("button", { name: `View actions for '${label}'` }).first().click();
			// The item's own menu: Frontend contains its node policies, so the first one is its own.
			return item.locator("umb-entity-actions-dropdown").first();
		};

		// Frontend first, while it is collapsed: expanded, hovering it lands on a node policy.
		const frontendMenu = await menuOf(CspConstants.policyTypes.frontend.label);
		await expect(frontendMenu.getByRole("button", { name: EntityActions.import, exact: true })).toBeVisible();
		await expect(frontendMenu.getByRole("button", { name: EntityActions.delete, exact: true })).toHaveCount(0);
		await umbracoUi.page.keyboard.press("Escape");

		await csp.expandTreeItem(CspConstants.policyTypes.frontend.label);
		const nodePolicyMenu = await menuOf(TestNodes.coffee);
		await expect(nodePolicyMenu.getByRole("button", { name: EntityActions.delete, exact: true })).toBeVisible();
		await umbracoUi.page.keyboard.press("Escape");

		// Back Office still has one action, Import, shown inline: a second one would add the menu.
		const backOfficeLabel = CspConstants.policyTypes.backoffice.label;
		const backOffice = csp.treeItemByLabel(backOfficeLabel);
		await backOffice.hover();
		await expect(backOffice.getByRole("button", { name: EntityActions.import, exact: true })).toBeVisible();
		await expect(backOffice.getByRole("button", { name: `View actions for '${backOfficeLabel}'` })).toHaveCount(0);
	});

	// umbConfirmModal renders string content as HTML, so the content name (user content) must reach it
	// as text. The API response is rewritten so the name carries markup.
	test("The delete confirmation shows the content name as text, not HTML", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const policy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee)).enabled().build(),
		);
		const markup = '<img src="x" data-mark="csp-injected" onerror="window.__cspXss = true">';
		await umbracoUi.page.route(`**/umbraco/csp/api/v1/Definitions/${policy.id}`, async (route) => {
			const response = await route.fetch();
			const body = await response.json();
			await route.fulfill({ response, json: { ...body, contentName: markup } });
		});

		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.page.goto(editUrl(policy.id));
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${markup} CSP Management`);

		const confirm = await csp.deleteNodePolicyFromTree(TestNodes.coffee);
		await expect(confirm).toContainText(markup);
		await expect(confirm.locator('[data-mark="csp-injected"]')).toHaveCount(0);
		expect(await umbracoUi.page.evaluate(() => (window as unknown as { __cspXss?: boolean }).__cspXss)).toBeUndefined();
		await confirm.getByRole("button", { name: "Cancel" }).click();
	});

	// A draft is built by the server. A response that arrives after the
	// user has opened another policy must not turn that policy into a draft: the draft counts as
	// unsaved changes, so Save would be enabled and would create a node policy instead.
	test("Opening another policy while a draft is loading keeps that policy", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const contentKey = await contentKeyOf(api, TestNodes.coffee);

		const draftRequest = "**/umbraco/csp/api/v1/Definitions/draft?*";
		let releaseDraft!: () => void;
		const draftReleased = new Promise<void>((resolve) => (releaseDraft = resolve));
		let markDraftRequested!: () => void;
		const draftRequested = new Promise<void>((resolve) => (markDraftRequested = resolve));
		await umbracoUi.page.route(draftRequest, async (route) => {
			markDraftRequested();
			await draftReleased;
			await route.continue();
		});

		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.page.goto(createUrl(contentKey));
		await draftRequested;

		await csp.treeItemByLabel(CspConstants.policyTypes.frontend.label).click();
		await expect(umbracoUi.page).toHaveURL(new RegExp(`/edit/${CspConstants.policyTypes.frontend.value}$`));
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${CspConstants.policyTypes.frontend.label} CSP Management`);

		// Let the draft's request finish now that the user has moved on. Wait until the page has
		// received the whole body, then let it run the task that hands the body to the workspace,
		// so the checks below see the result of applying it rather than the state before it.
		const draftResponse = umbracoUi.page.waitForResponse(draftRequest);
		releaseDraft();
		await (await draftResponse).finished();
		await umbracoUi.page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${CspConstants.policyTypes.frontend.label} CSP Management`);
		await expect(umbracoUi.page.locator('[data-mark="csp-node-info"]')).toHaveCount(0);
		await expect(csp.workspace().getByRole("button", { name: "Save", exact: true })).toBeDisabled();
		expect(await api.getNodePolicies()).toHaveLength(0);
	});

	// A stale or hand-typed create URL: the content doesn't exist. Reported on load, not as a failed save.
	test("A create URL for content that doesn't exist shows an error instead of a draft", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const csp = new CspTestHelpers(umbracoUi);

		await umbracoUi.page.goto(createUrl(crypto.randomUUID()));

		const unavailable = "A node policy cannot be created here.";
		await expect(csp.workspace().getByText(unavailable)).toBeVisible();
		// The same for a culture that isn't one of the site's languages.
		await umbracoUi.page.goto(createUrl(await contentKeyOf(api, TestNodes.coffee), "nl-NL"));
		await expect(csp.workspace().getByText(unavailable)).toBeVisible();
		await expect(umbracoUi.page.locator('[data-mark="csp-node-info"]')).toHaveCount(0);
		// Every view reports the same error, not a generic "no definition" message.
		for (const [tab, view] of [
			[WorkspaceTabs.settings, "umb-csp-settings-view"],
			[WorkspaceTabs.effective, "umb-csp-effective-view"],
		]) {
			await csp.workspaceTab(tab).click();
			await expect(umbracoUi.page.locator(view)).toBeVisible();
			await expect(csp.workspace().getByText(unavailable)).toBeVisible();
		}
		await expect(csp.workspace().getByRole("button", { name: "Save", exact: true })).toBeDisabled();
		expect(await api.getNodePolicies()).toHaveLength(0);
	});

	// "Cannot be created here" is for a draft the server refuses. A request that fails for another
	// reason must not send the editor looking for a problem with the content.
	test("A draft that fails to load reports the failure, not a problem with the content", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const contentKey = await contentKeyOf(api, TestNodes.coffee);
		await umbracoUi.page.route("**/umbraco/csp/api/v1/Definitions/draft?*", (route) =>
			route.fulfill({ status: 500, json: { title: "The server is having a bad day", status: 500 } }),
		);
		const csp = new CspTestHelpers(umbracoUi);

		await umbracoUi.page.goto(createUrl(contentKey));

		await expect(csp.workspace().getByLabel("CSP Source")).toHaveCount(0);
		await expect(csp.workspace().getByRole("button", { name: "Save", exact: true })).toBeDisabled();
		await expect(csp.workspace().getByText("A node policy cannot be created here.")).toHaveCount(0);
		await expect(csp.workspace().getByText("The new policy could not be loaded.")).toBeVisible();
	});

	// The same for a create URL of content that already has a policy for that culture: there can
	// only be one, and Save would be refused.
	test("A create URL for content that already has that policy shows an error instead of a draft", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const contentKey = await contentKeyOf(api, TestNodes.coffee);
		await api.createNodePolicy(CspDefinitionBuilder.nodePolicy(contentKey, TestCultures.da).build());
		const csp = new CspTestHelpers(umbracoUi);

		await umbracoUi.page.goto(createUrl(contentKey, TestCultures.da));
		await expect(csp.workspace().getByText("A node policy cannot be created here.")).toBeVisible();
		await expect(csp.workspace().getByRole("button", { name: "Save", exact: true })).toBeDisabled();

		// Another culture of the same content is free.
		await umbracoUi.page.goto(createUrl(contentKey, TestCultures.en));
		await expect(csp.workspaceEditor()).toHaveAttribute("headline", `${TestNodes.coffee} (${TestCultures.en}) CSP Management`);
	});

	// A policy whose content or language is gone is kept but applies to nothing. The API responses
	// are rewritten, so no content has to be deleted from the test site.
	test("An orphaned policy is marked as not in use", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const policy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee)).enabled().build(),
		);
		await umbracoUi.page.route(`**/umbraco/csp/api/v1/Definitions/${policy.id}`, async (route) => {
			const response = await route.fetch();
			await route.fulfill({ response, json: { ...(await response.json()), isOrphaned: true } });
		});
		await umbracoUi.page.route("**/umbraco/csp/api/v1/Definitions/node-policies", async (route) => {
			const response = await route.fetch();
			const policies = (await response.json()) as Array<{ id: string }>;
			await route.fulfill({ response, json: policies.map((p) => ({ ...p, isOrphaned: true })) });
		});

		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.page.goto(editUrl(policy.id));
		const nodeInfo = umbracoUi.page.locator('[data-mark="csp-node-info"]');
		await expect(nodeInfo.locator('[data-mark="csp-node-orphaned"]')).toContainText("This policy applies to no requests");
		await expect(nodeInfo.locator('[data-mark="csp-node-culture"]')).toHaveCount(0);
		// It has no place in the content tree, so the tree opens the folder of policies not in use.
		await expect(csp.treeItemByLabel("Not in use").locator(`uui-menu-item[label="${TestNodes.coffee}"]`)).toBeVisible();

		// No request gets it, so there is no effective policy to show.
		await csp.workspaceTab(WorkspaceTabs.effective).click();
		await expect(umbracoUi.page.locator('[data-mark="csp-effective-orphaned"]')).toContainText("This policy applies to no requests");
		await expect(umbracoUi.page.locator('[data-mark="csp-effective-from"]')).toHaveCount(0);
	});

	// The link is a route of Umbraco's content section, so follow it to see that it still opens the content.
	test("Open content item opens the content of the policy", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const contentKey = await contentKeyOf(api, TestNodes.coffee);
		const policy = await api.createNodePolicy(CspDefinitionBuilder.nodePolicy(contentKey).build());

		await umbracoUi.page.goto(editUrl(policy.id));
		await umbracoUi.page.locator('[data-mark="csp-node-info"]').getByRole("link", { name: "Open content item" }).click();

		await expect(umbracoUi.page).toHaveURL(new RegExp(`/section/content/workspace/document/edit/${contentKey}`));
		await expect(umbracoUi.page.locator("umb-document-workspace-editor")).toBeVisible();
		await expect(umbracoUi.page.locator("umb-document-workspace-editor #name-input input")).toHaveValue(TestNodes.coffee);
	});
});

test.describe("Node policies: what a request gets", () => {
	test("The Effective view shows the header, where it comes from, and follows the culture", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		const coffee = await contentKeyOf(api, TestNodes.coffee);
		const danishPolicy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(coffee, TestCultures.da)
				.enabled()
				.withSource("da.example.com", ["default-src"])
				.build(),
		);
		const extraPolicy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(TestPages.journal.contentKey)
				.enabled()
				.extending()
				.withSource("extra.example.com", ["default-src"])
				.build(),
		);
		const csp = new CspTestHelpers(umbracoUi);
		const from = umbracoUi.page.locator('[data-mark="csp-effective-from"]');
		const header = umbracoUi.page.locator('[data-mark="csp-effective-header"]');
		const culture = umbracoUi.page.locator('[data-mark="csp-effective-culture"] select');

		// The site's own policy, for its culture. Nothing to open: it is this policy.
		await umbracoUi.page.goto(editUrl(danishPolicy.id));
		await csp.workspaceTab(WorkspaceTabs.effective).click();
		await expect(from).toContainText(`The policy of ${TestNodes.coffee} (${TestCultures.da})`);
		await expect(from.locator("uui-button")).toHaveCount(0);
		await expect(header).toContainText("Content-Security-Policy:");
		await expect(header).toContainText("default-src da.example.com");
		await expect(umbracoUi.page.locator('[data-mark="csp-effective-directives"] uui-table-row')).toHaveCount(1);

		// In the other culture the site has no policy, so it gets the Frontend policy.
		await culture.selectOption(TestCultures.en);
		await expect(from).toContainText("The Frontend policy");
		await expect(header).toContainText("default-src global.example.com");
		await expect(from.locator("uui-button")).toHaveAttribute("href", new RegExp(CspConstants.policyTypes.frontend.value));

		// An inherit-and-add policy: its sources on top of what the page inherits, per culture.
		await umbracoUi.page.goto(editUrl(extraPolicy.id));
		await csp.workspaceTab(WorkspaceTabs.effective).click();
		await expect(from).toContainText(`The policy of ${TestPages.journal.name}, added to the policy it inherits`);
		await expect(header).toContainText("global.example.com");
		await expect(header).toContainText("extra.example.com");
		await culture.selectOption(TestCultures.da);
		await expect(header).toContainText("da.example.com");
		await expect(header).toContainText("extra.example.com");
		await expect(header).not.toContainText("global.example.com");

		// Evaluate checks what the page gets, since the extra sources are not a policy on their own.
		await csp.workspaceTab(WorkspaceTabs.evaluate).click();
		await expect(umbracoUi.page.locator('[data-mark="csp-evaluates-effective"]')).toBeVisible();
		await expect(umbracoUi.page.locator("umb-csp-evaluate-view")).toContainText("extra.example.com");
	});

	test("A draft shows what the content gets without it, and the global policies have no Effective view", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		const sitePolicy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee))
				.enabled()
				.withSource("site.example.com", ["default-src"])
				.build(),
		);
		const csp = new CspTestHelpers(umbracoUi);
		await umbracoUi.reloadPage();

		await csp.navigateToWorkspace("frontend");
		await expect(csp.workspaceTab(WorkspaceTabs.settings)).toBeVisible();
		await expect(csp.workspaceTab(WorkspaceTabs.effective)).toHaveCount(0);

		await umbracoUi.page.goto(createUrl(TestPages.journal.contentKey));
		await csp.workspaceTab(WorkspaceTabs.effective).click();
		await expect(umbracoUi.page.locator('[data-mark="csp-effective-note"]')).toContainText("not saved yet");
		const from = umbracoUi.page.locator('[data-mark="csp-effective-from"]');
		await expect(from).toContainText(`The policy of ${TestNodes.coffee}`);
		await expect(from.locator("uui-button")).toHaveAttribute("href", new RegExp(sitePolicy.id));
		await expect(umbracoUi.page.locator('[data-mark="csp-effective-header"]')).toContainText("default-src site.example.com");
	});

	test("A policy that is switched off or has no sources sends no header, and the view says so", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		const policy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee)).enabled().build(),
		);
		const csp = new CspTestHelpers(umbracoUi);

		await umbracoUi.page.goto(editUrl(policy.id));
		await csp.workspaceTab(WorkspaceTabs.effective).click();
		const noHeader = umbracoUi.page.locator('[data-mark="csp-effective-no-header"]');
		await expect(noHeader).toContainText("has no sources yet");
		await expect(umbracoUi.page.locator('[data-mark="csp-effective-header"]')).toHaveCount(0);
		expect(await headerOn(page, TestPaths.coffeeEn)).toBeUndefined();
	});
});

test.describe("Node policies: switching back to the inherited policy", () => {
	test("Turning a node policy off falls back to Frontend, turning it on overrides again", async ({ umbracoUi, page }) => {
		const api = new CspApiHelpers(page.request);
		await api.saveDefinition(frontendWith("global.example.com"));
		const policy = await api.createNodePolicy(
			CspDefinitionBuilder.nodePolicy(await contentKeyOf(api, TestNodes.coffee))
				.enabled()
				.withSource("domain-only.example.com", ["default-src"])
				.build(),
		);
		const csp = new CspTestHelpers(umbracoUi);
		const headerOnSite = () => headerOn(page, TestPaths.coffeeEn);

		await umbracoUi.page.goto(editUrl(policy.id));
		await csp.workspaceTab(WorkspaceTabs.settings).click();
		const summary = csp.workspace().locator('[data-mark="csp-status-summary"]');
		const toggle = csp.workspace().locator('[data-mark="csp-status-toggle"]');
		await expect(summary).toHaveText(`This policy applies to ${TestNodes.coffee} and the pages below it.`);
		await expect(toggle).toHaveAttribute("label", "Use this policy");

		// Off: the content gets what it inherits (here the Frontend policy), and the tree fades the policy
		// and signs it as switched off.
		await toggle.click();
		await expect(summary).toContainText(`Requests for ${TestNodes.coffee} and the pages below it get the inherited policy`);
		await expect(toggle).toHaveAttribute("label", "Use the inherited policy");
		await csp.saveAndExpectSaved();
		await csp.expandTreeItem(CspConstants.policyTypes.frontend.label);
		await expect.poll(() => treeItemState(csp, TestNodes.coffee)).toEqual({ muted: true, switchedOff: true });
		expect(await headerOnSite()).toContain("global.example.com");
		expect(await headerOnSite()).not.toContain("domain-only.example.com");

		// On again: the node policy overrides the Frontend policy.
		await toggle.click();
		await csp.save();
		await expect.poll(() => treeItemState(csp, TestNodes.coffee)).toEqual({ muted: false, switchedOff: false });
		expect(await headerOnSite()).toContain("domain-only.example.com");
		expect(await headerOnSite()).not.toContain("global.example.com");
	});
});
