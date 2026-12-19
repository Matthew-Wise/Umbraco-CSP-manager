/** Custom element selectors used in Playwright locators */
export const Selectors = {
	sidebar: "umb-section-sidebar",
	menuItem: "uui-menu-item",
	workspace: "umb-csp-management-workspace",
	workspaceEditor: "umb-workspace-editor",
	dashboard: "umb-csp-section-dashboard",
	importModal: "umb-csp-import-modal",
	addNodePolicyModal: "umb-csp-add-node-policy-modal",
	dialogLayout: "uui-dialog-layout",
	tab: "uui-tab",
} as const;

/** Workspace view tab labels */
export const WorkspaceTabs = {
	sources: "Sources",
	settings: "Settings",
	evaluate: "Evaluate",
	/** Node policies only: what a request for the content gets today. */
	effective: "Effective",
} as const;

/** Dashboard button labels */
export const DashboardButtons = {
	configureFrontend: "Configure Front-end CSP",
	configureBackoffice: "Configure Back-office CSP",
} as const;

/** Entity action labels */
export const EntityActions = {
	import: "Import...",
	addNodePolicy: "Add Node Policy",
	delete: "Delete…",
} as const;

/**
 * The two sample sites on the test site (uSync/v18/Content), by the name of their home page: the
 * content nodes with a hostname.
 */
export const TestNodes = {
	/** Nordlys Coffee Roasters: English (en-US) and Danish (da-DK), a hostname per culture. */
	coffee: "Nordlys Coffee Roasters",
	/** Harbourside Live: English only, on two hostnames of its own. */
	events: "Harbourside Live",
} as const;

/**
 * The hostnames (Culture and Hostnames) the two sites are seeded with, in the order a fresh site has
 * them: uSync imports them in alphabetical order.
 */
export const TestHostnames = {
	coffee: ["localhost:44370/da", "localhost:44370"],
	events: ["events.localhost:44370", "localhost:44370/events"],
} as const;

/**
 * Where each site and culture starts on https://localhost:44370, without the trailing slash (a
 * request adds it). `events.localhost` isn't used: Node can't resolve it everywhere.
 */
export const TestPaths = {
	coffeeEn: "",
	coffeeDa: "/da",
	events: "/events",
} as const;

/** Pages of the coffee site without a hostname of their own. */
export const TestPages = {
	/** The article listing: its name is the same in both languages. */
	journal: {
		name: "Journal",
		contentKey: "c7d00eb1-7fc0-4456-b3e0-03d954fc26be",
		paths: { en: "/journal", da: "/da/journal" },
	},
	/** An article below the Journal. */
	v60Article: {
		name: "How to Brew with a V60",
		contentKey: "b4c3f307-a22b-42d6-9c75-b8b774fd0338",
		paths: { en: "/journal/how-to-brew-with-a-v60", da: "/da/journal/saadan-brygger-du-med-v60" },
	},
	/** A page next to the Journal. */
	ourCoffee: {
		name: "Our Coffee",
		paths: { en: "/our-coffee", da: "/da/vores-kaffe" },
	},
} as const;

/** The languages of the test site (uSync/v18/Languages). en-US is the default. */
export const TestCultures = {
	en: "en-US",
	da: "da-DK",
} as const;

/**
 * Well-known CSP strings for import tests.
 * All directives used are in Constants.AllDirectives on the backend.
 */
export const TestCspStrings = {
	/**
	 * Produces 3 distinct sources:
	 *   'self'              → default-src, script-src, style-src
	 *   https://example.com → script-src
	 *   'unsafe-inline'     → style-src
	 */
	threeSourceImport:
		"default-src 'self'; script-src 'self' https://example.com; style-src 'self' 'unsafe-inline';",
} as const;
