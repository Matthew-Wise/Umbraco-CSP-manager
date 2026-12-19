import type { CspApiNodePolicy } from '@/api';

/**
 * A content node in the policy tree: a node with at least one policy, or a node on the way to one.
 * The tree under Frontend mirrors the Content tree, pruned to the branches that hold a policy, so a
 * policy sits where its content sits and below the policies it builds on.
 */
export interface CspTreeContentEntry {
	contentKey: string;
	/** The content node's name. User content: only ever render it as text. */
	name: string;
	/** The icon of the content node's document type, if it has one. */
	icon: string | null;
	sortOrder: number;
	/** The node's policy for all cultures, if it has one. */
	policy?: CspApiNodePolicy;
	/** The node's policies for one culture, by culture. */
	culturePolicies: CspApiNodePolicy[];
	children: CspTreeContentEntry[];
	parent?: CspTreeContentEntry;
}

export interface CspNodePolicyTree {
	/** The content nodes at the top of the tree under Frontend, in Content tree order. */
	roots: CspTreeContentEntry[];
	/** Policies that apply to nothing: their content was deleted or is in the recycle bin, or their language is gone. */
	orphans: CspApiNodePolicy[];
	byContentKey: Map<string, CspTreeContentEntry>;
	/** Every policy that has a place in the tree, with the content entry it sits on. */
	byPolicyId: Map<string, { policy: CspApiNodePolicy; entry: CspTreeContentEntry }>;
}

const toNumber = (value: number | string | null | undefined): number => {
	const n = typeof value === 'string' ? Number(value) : value;
	return typeof n === 'number' && Number.isFinite(n) ? n : 0;
};

const byContentOrder = (a: CspTreeContentEntry, b: CspTreeContentEntry) =>
	a.sortOrder - b.sortOrder || a.name.localeCompare(b.name) || a.contentKey.localeCompare(b.contentKey);

const byCulture = (a: CspApiNodePolicy, b: CspApiNodePolicy) => (a.culture ?? '').localeCompare(b.culture ?? '');

/** Builds the policy tree from the flat list the server returns. Pure, so it is cheap to rebuild on every request. */
export function buildNodePolicyTree(policies: ReadonlyArray<CspApiNodePolicy>): CspNodePolicyTree {
	const byContentKey = new Map<string, CspTreeContentEntry>();
	const byPolicyId = new Map<string, { policy: CspApiNodePolicy; entry: CspTreeContentEntry }>();
	const roots: CspTreeContentEntry[] = [];
	const orphans: CspApiNodePolicy[] = [];

	const ensureEntry = (
		contentKey: string,
		name: string,
		icon: string | null | undefined,
		sortOrder: number | string | null | undefined,
		parent: CspTreeContentEntry | undefined,
	): CspTreeContentEntry => {
		let entry = byContentKey.get(contentKey);
		if (!entry) {
			entry = { contentKey, name, icon: icon ?? null, sortOrder: toNumber(sortOrder), culturePolicies: [], children: [], parent };
			byContentKey.set(contentKey, entry);
			(parent ? parent.children : roots).push(entry);
		}
		return entry;
	};

	for (const policy of policies) {
		// An orphan has no place in the content tree: its node is gone, or its culture applies to nothing.
		if (policy.isOrphaned) {
			orphans.push(policy);
			continue;
		}

		let parent: CspTreeContentEntry | undefined;
		for (const ancestor of policy.ancestors ?? []) {
			parent = ensureEntry(ancestor.contentKey, ancestor.contentName, ancestor.icon, ancestor.sortOrder, parent);
		}

		const entry = ensureEntry(policy.contentKey, policy.contentName ?? '', policy.contentIcon, policy.contentSortOrder, parent);
		if (policy.culture) {
			entry.culturePolicies.push(policy);
		} else {
			entry.policy = policy;
		}
		byPolicyId.set(policy.id, { policy, entry });
	}

	for (const entry of byContentKey.values()) {
		entry.children.sort(byContentOrder);
		entry.culturePolicies.sort(byCulture);
	}
	roots.sort(byContentOrder);

	return { roots, orphans, byContentKey, byPolicyId };
}

/** The entries from the top of the tree down to this one's parent. */
export function entryAncestors(entry: CspTreeContentEntry): CspTreeContentEntry[] {
	const ancestors: CspTreeContentEntry[] = [];
	for (let current = entry.parent; current; current = current.parent) {
		ancestors.unshift(current);
	}
	return ancestors;
}
