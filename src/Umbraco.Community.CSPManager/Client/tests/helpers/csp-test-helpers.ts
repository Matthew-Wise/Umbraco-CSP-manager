import { expect, type Locator } from "@playwright/test";
import { CspConstants } from "../../src/constants";
import { Selectors, EntityActions } from "./test-constants";

type PolicyKey = "frontend" | "backoffice";

const POLICY_LABELS: Record<PolicyKey, string> = {
	frontend: CspConstants.policyTypes.frontend.label,
	backoffice: CspConstants.policyTypes.backoffice.label,
};

/**
 * UI helpers for CSP Manager E2E tests.
 *
 * Encodes hard-won learnings:
 * - `umb-csp-import-modal` uses `:host { display: contents }` — use `waitForModalOpen()`,
 *   not `toBeVisible()` on the modal host element.
 * - Entity actions render directly on tree items — hover first, then click by button label.
 * - Workspace URLs use policy type UUIDs, not string aliases.
 */
export class CspTestHelpers {
	constructor(private umbracoUi: any) {}

	// ── Navigation ────────────────────────────────────────────────────────────

	/** Navigate to the CSP Manager section. */
	async goToSection(): Promise<void> {
		await this.umbracoUi.goToBackOffice();
		await this.umbracoUi.login.goToSection(CspConstants.section.label);
	}

	/**
	 * Navigate to a CSP policy workspace by clicking the tree item.
	 * Waits for the workspace element to be visible before returning.
	 */
	async navigateToWorkspace(policy: PolicyKey): Promise<void> {
		const label = POLICY_LABELS[policy];
		await expect(this.sidebar()).toBeVisible();
		await this.treeItem(label).click();
		await expect(this.workspace()).toBeVisible();
	}

	// ── Locators ──────────────────────────────────────────────────────────────

	/** The section sidebar element. */
	sidebar(): Locator {
		return this.umbracoUi.page.locator(Selectors.sidebar);
	}

	/**
	 * A tree item (uui-menu-item) filtered by its visible label text.
	 * Scoped to the sidebar to avoid ambiguity with other menu items.
	 */
	treeItem(label: string): Locator {
		return this.sidebar().locator(Selectors.menuItem).filter({ hasText: label });
	}

	/**
	 * The tree item with exactly this label. Unlike `treeItem`, it doesn't also match a parent
	 * whose text includes the label (e.g. Frontend, which contains its node policies).
	 */
	treeItemByLabel(label: string): Locator {
		return this.sidebar().locator(`${Selectors.menuItem}[label="${label}"]`);
	}

	/** Expands a tree item if it isn't already. */
	async expandTreeItem(label: string): Promise<void> {
		const item = this.treeItemByLabel(label);
		if ((await item.getAttribute("show-children")) === null) {
			await item.getByRole("button", { name: "Expand child items" }).first().click();
		}
	}

	/** The CSP management workspace element. */
	workspace(): Locator {
		return this.umbracoUi.page.locator(Selectors.workspace);
	}

	/** The generic workspace editor wrapper element. */
	workspaceEditor(): Locator {
		return this.umbracoUi.page.locator(Selectors.workspaceEditor);
	}

	/**
	 * A workspace view tab by its label text.
	 * Scoped to the workspace editor to avoid matching section-level tabs.
	 */
	workspaceTab(tabLabel: string): Locator {
		return this.workspaceEditor().locator(Selectors.tab).filter({ hasText: tabLabel });
	}

	/** Clicks the workspace's Save button. */
	async save(): Promise<void> {
		await this.workspace().getByRole("button", { name: "Save", exact: true }).click();
	}

	/** Saves an existing policy and waits for the confirmation. */
	async saveAndExpectSaved(): Promise<void> {
		await this.save();
		await expect(this.umbracoUi.page.locator("uui-toast-notification").filter({ hasText: "Changes Saved" })).toBeVisible();
	}

	/** The CSP Manager section dashboard. */
	dashboard(): Locator {
		return this.umbracoUi.page.locator(Selectors.dashboard);
	}

	/** The import CSP modal element. */
	importModal(): Locator {
		return this.umbracoUi.page.locator(Selectors.importModal);
	}

	// ── Entity Actions ────────────────────────────────────────────────────────

	/**
	 * Open an entity action on a tree item.
	 *
	 * Entity actions render as buttons directly alongside the tree item — hover
	 * to make them visible, then click by label.
	 */
	async openEntityAction(policyLabel: string, actionLabel: string): Promise<void> {
		const item = this.treeItem(policyLabel);
		await item.hover();
		await item.getByRole("button", { name: actionLabel }).click();
	}

	/**
	 * Open an entity action that isn't the tree item's inline action: those live in the
	 * "View actions for ..." dropdown.
	 */
	async openEntityActionFromMenu(itemLabel: string, actionLabel: string): Promise<void> {
		const item = this.treeItemByLabel(itemLabel);
		await item.hover();
		await item.getByRole("button", { name: `View actions for '${itemLabel}'` }).first().click();
		// Scoped to the item's own dropdown: another tree item's inline action can have the same label
		// (Back Office's inline Import..., say), and a page-wide match would find that one first.
		await item.locator("umb-entity-actions-dropdown").first().getByRole("button", { name: actionLabel, exact: true }).click();
	}

	/**
	 * Chooses "Delete…" in the tree menu of a node policy, which opens the confirmation. Node
	 * policies are below Frontend, so that item is expanded first.
	 */
	async deleteNodePolicyFromTree(policyLabel: string): Promise<Locator> {
		await this.expandTreeItem(POLICY_LABELS.frontend);
		await this.openEntityActionFromMenu(policyLabel, EntityActions.delete);
		return this.umbracoUi.page.locator("umb-confirm-modal");
	}

	/** The add node policy modal (sidebar). */
	addNodePolicyModal(): Locator {
		return this.umbracoUi.page.locator(Selectors.addNodePolicyModal);
	}

	/** The culture select of the add node policy modal. */
	addNodePolicyCulture(): Locator {
		return this.addNodePolicyModal().locator('[data-mark="csp-node-policy-culture"] select');
	}

	/** Opens the add node policy modal from the Frontend tree item. */
	async openAddNodePolicyModal(): Promise<Locator> {
		await this.openEntityActionFromMenu(POLICY_LABELS.frontend, EntityActions.addNodePolicy);
		const modal = this.addNodePolicyModal();
		await expect(modal.locator("umb-body-layout")).toBeVisible();
		return modal;
	}

	/**
	 * With a content node chosen in the add node policy modal: sets the culture (default: all
	 * cultures) and the policy type (default: complete policy), then continues to the draft.
	 */
	async continueToDraft(options: { culture?: string; extending?: boolean } = {}): Promise<void> {
		const modal = this.addNodePolicyModal();
		if (options.culture) {
			await this.addNodePolicyCulture().selectOption(options.culture);
		}
		if (options.extending) {
			await modal.locator('[data-mark="csp-node-policy-inheritance"] uui-radio[value="Extend"]').click();
		}
		await modal.locator('[data-mark="csp-add-node-policy-continue"]').click();
		await expect(this.umbracoUi.page).toHaveURL(/\/workspace\/csp-policy\/create\//);
	}

	/** Starts a draft node policy for one of the sites, through the modal's shortcuts. */
	async createDraftForSite(siteName: string, options: { culture?: string; extending?: boolean } = {}): Promise<void> {
		const modal = await this.openAddNodePolicyModal();
		await modal.locator(`uui-ref-node[name="${siteName}"]`).click();
		await this.continueToDraft(options);
	}

	// ── Import Modal ──────────────────────────────────────────────────────────

	/**
	 * Open the Import CSP modal for the given policy.
	 * Waits for the modal to be ready before returning.
	 */
	async openImportModal(policy: PolicyKey): Promise<void> {
		await expect(this.sidebar()).toBeVisible();
		// Frontend's inline action is Add Node Policy, so Import is in its "..." menu. Back Office
		// has only Import, which Umbraco renders inline with no menu.
		if (policy === "frontend") {
			await this.openEntityActionFromMenu(POLICY_LABELS[policy], EntityActions.import);
		} else {
			await this.openEntityAction(POLICY_LABELS[policy], EntityActions.import);
		}
		await this.waitForModalOpen();
	}

	/**
	 * Wait for the import modal to be open and ready for interaction.
	 *
	 * `umb-csp-import-modal` uses `:host { display: contents }` so Playwright
	 * considers the host element itself "hidden". Checking `uui-dialog-layout`
	 * (the first visible interior element) confirms the modal is truly open.
	 */
	async waitForModalOpen(): Promise<void> {
		await expect(this.umbracoUi.page.locator(Selectors.dialogLayout)).toBeVisible({
			timeout: 10000,
		});
	}
}
