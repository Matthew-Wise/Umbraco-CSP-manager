import { UmbContextToken } from '@umbraco-cms/backoffice/context-api';
import type { UmbControllerHost } from '@umbraco-cms/backoffice/controller-api';
import { UmbControllerBase } from '@umbraco-cms/backoffice/class-api';
import { UMB_WORKSPACE_CONTEXT } from '@umbraco-cms/backoffice/workspace';
import type { UmbWorkspaceContext, UmbRoutableWorkspaceContext } from '@umbraco-cms/backoffice/workspace';
import { UmbWorkspaceRouteManager } from '@umbraco-cms/backoffice/workspace';
import { UmbObjectState } from '@umbraco-cms/backoffice/observable-api';
import { UMB_DISCARD_CHANGES_MODAL, umbOpenModal } from '@umbraco-cms/backoffice/modal';
import { UMB_ACTION_EVENT_CONTEXT, type UmbActionEventContext } from '@umbraco-cms/backoffice/action';
import { UmbEntityDeletedEvent } from '@umbraco-cms/backoffice/entity-action';
import { CspPolicyInheritance, type CspApiDefinition } from '@/api';
import { UmbCspDefinitionContext, UmbCspDirectivesContext } from '@/contexts/index';
import {
	CSP_CREATE_NODE_POLICY_WORKSPACE_PATH_PATTERN,
	CSP_EDIT_POLICY_WORKSPACE_PATH_PATTERN,
	cspEditPolicyPath,
	cultureFromCreatePathSegment,
} from '@/paths';
import { UmbApiError, UmbError, type UmbCancelError } from '@umbraco-cms/backoffice/resources';
import { UmbLocalizationController } from '@umbraco-cms/backoffice/localization-api';
import { CspConstants, isGlobalPolicyId, type PolicyType } from '@/constants';
import { reloadNodePoliciesInTree } from '../../tree/reload-node-policies.js';
import { CspRevealInTreeController } from '../../tree/reveal-in-tree.js';

export interface WorkspaceState {
	definition: CspApiDefinition | null;
	persistedDefinition: CspApiDefinition | null;
	availableDirectives: string[];
	loading: boolean;
	/** True for an unsaved node policy draft (create route); it is created on the first save. */
	isNew?: boolean;
	error?: UmbError | UmbApiError | UmbCancelError | Error | undefined;
}

const ID_TO_POLICY_TYPE: Record<string, PolicyType> = {
	[CspConstants.policyTypes.frontend.value]: CspConstants.policyTypes.frontend,
	[CspConstants.policyTypes.backoffice.value]: CspConstants.policyTypes.backoffice,
};

export class UmbCspManagerWorkspaceContext
	extends UmbControllerBase
	implements UmbWorkspaceContext, UmbRoutableWorkspaceContext
{
	public readonly workspaceAlias = CspConstants.workspace.alias;
	public readonly routes = new UmbWorkspaceRouteManager(this);

	#policyId: string | null = null;
	#allowNavigateAway = false;
	// Bumped by every route load. A response that arrives after the route has changed again (e.g. the
	// user clicks another policy while a draft is still loading) must not overwrite the newer state.
	#loadVersion = 0;
	// What a request for the policy's content gets, per culture, as worked out from the saved copy
	// in `saved`: asked for by more than one view, and only different once a policy is saved.
	#effective?: {
		contentKey: string;
		saved: CspApiDefinition | null;
		byCulture: Map<string, Promise<CspApiDefinition | undefined>>;
	};
	// What the node policy adds to. Other policies decide it, so it is asked for again whenever a
	// policy is opened: one of them may have been saved in between.
	#inherited?: { key: string; request: Promise<CspApiDefinition | undefined> };

	#state = new UmbObjectState<WorkspaceState>({
		definition: null,
		persistedDefinition: null,
		availableDirectives: [],
		loading: true,
	});

	#cspDefinitionContext: UmbCspDefinitionContext;
	#cspDirectivesContext: UmbCspDirectivesContext;
	#revealInTree: CspRevealInTreeController;
	#actionEventContext?: UmbActionEventContext;
	#localize = new UmbLocalizationController(this);

	readonly state = this.#state.asObservable();

	getEntityType(): string {
		return CspConstants.workspace.entityType;
	}

	getUnique(): string | null {
		return this.#policyId;
	}

	getPolicyType(): PolicyType {
		if (this.#policyId && ID_TO_POLICY_TYPE[this.#policyId]) {
			return ID_TO_POLICY_TYPE[this.#policyId];
		}
		// Node policies replace or add to the frontend policy.
		return CspConstants.policyTypes.frontend;
	}

	/** True when this workspace edits a node policy (saved or a new draft) rather than a global one. */
	isNodePolicy(): boolean {
		return this.#state.getValue().isNew === true || (this.#policyId !== null && !isGlobalPolicyId(this.#policyId));
	}

	/**
	 * True for an "inherit and add" node policy: only its sources and its on/off switch are its own,
	 * the rest comes from the policy it adds to.
	 */
	isExtending(): boolean {
		return this.#state.getValue().definition?.inheritance === CspPolicyInheritance.EXTEND;
	}

	/**
	 * What a frontend request for the content of this node policy gets today, for a culture (the
	 * default language when `null`). The server works it out from the saved policies, so the
	 * answer is kept until this policy is saved or loaded again; unsaved edits don't change it.
	 * Resolves to `undefined` when there is no node policy, or the request failed.
	 */
	getEffective(culture: string | null): Promise<CspApiDefinition | undefined> {
		const { definition, persistedDefinition: saved } = this.#state.getValue();
		const contentKey = definition?.contentKey;
		if (!contentKey) {
			return Promise.resolve(undefined);
		}

		if (this.#effective?.contentKey !== contentKey || this.#effective.saved !== saved) {
			this.#effective = { contentKey, saved, byCulture: new Map() };
		}

		const { byCulture } = this.#effective;
		const key = (culture ?? '').toLowerCase();
		let request = byCulture.get(key);
		if (!request) {
			request = this.#cspDefinitionContext.getEffective(contentKey, culture).then(({ data }) => {
				// A failure isn't an answer: ask again next time.
				if (!data) byCulture.delete(key);
				return data;
			});
			byCulture.set(key, request);
		}

		return request;
	}

	/**
	 * What this node policy inherits: the policy a request for its content would get without it,
	 * which an "inherit and add" policy adds its sources to. It doesn't depend on this policy, saved
	 * or not. For a policy for all cultures the server answers for the default language. Resolves to
	 * `undefined` when there is no node policy, or the request failed.
	 */
	getInherited(): Promise<CspApiDefinition | undefined> {
		const definition = this.#state.getValue().definition;
		const contentKey = definition?.contentKey;
		if (!contentKey) {
			return Promise.resolve(undefined);
		}

		const key = `${contentKey}|${(definition.culture ?? '').toLowerCase()}`;
		if (this.#inherited?.key !== key) {
			const request = this.#cspDefinitionContext.getInherited(contentKey, definition.culture).then(({ data }) => {
				// A failure isn't an answer: ask again next time.
				if (!data && this.#inherited?.request === request) this.#inherited = undefined;
				return data;
			});
			this.#inherited = { key, request };
		}

		return this.#inherited.request;
	}

	constructor(host: UmbControllerHost) {
		super(host);

		this.#cspDefinitionContext = new UmbCspDefinitionContext(this);
		this.#cspDirectivesContext = new UmbCspDirectivesContext(this);
		this.#revealInTree = new CspRevealInTreeController(this);

		this.provideContext(UMB_CSP_MANAGER_WORKSPACE_CONTEXT, this);
		this.provideContext(UMB_WORKSPACE_CONTEXT, this);

		// Listen for navigation events to show discard changes modal
		window.addEventListener('willchangestate', this.#onWillNavigate);
		// Listen for external saves (e.g. import action) to reload definition
		window.addEventListener('csp:definition-saved', this.#onDefinitionSaved as EventListener);
		// Listen for a node policy deleted from its tree menu, to leave it when it is the one shown
		this.consumeContext(UMB_ACTION_EVENT_CONTEXT, (context) => {
			this.#actionEventContext?.removeEventListener(UmbEntityDeletedEvent.TYPE, this.#onEntityDeleted as EventListener);
			this.#actionEventContext = context;
			this.#actionEventContext?.addEventListener(UmbEntityDeletedEvent.TYPE, this.#onEntityDeleted as EventListener);
		});

		this.routes.setRoutes([
			{
				path: CSP_EDIT_POLICY_WORKSPACE_PATH_PATTERN.toString(),
				component: () => import('../csp-management-workspace.element.js'),
				setup: (_component, info) => {
					const unique = info.match.params.unique;
					this.#load(unique);
				},
			},
			{
				path: CSP_CREATE_NODE_POLICY_WORKSPACE_PATH_PATTERN.toString(),
				component: () => import('../csp-management-workspace.element.js'),
				setup: (_component, info) => {
					const { contentKey, culture, inheritance } = info.match.params;
					this.#loadNew(
						decodeURIComponent(contentKey),
						cultureFromCreatePathSegment(culture),
						inheritance === CspPolicyInheritance.EXTEND ? CspPolicyInheritance.EXTEND : CspPolicyInheritance.REPLACE,
					);
				},
			},
		]);
	}

	async #load(unique: string) {
		const version = ++this.#loadVersion;
		this.#inherited = undefined;
		this.#policyId = unique;
		this.#state.update({ isNew: false });
		// A node policy can sit deep below Frontend: open its branch of the tree.
		if (!isGlobalPolicyId(unique)) {
			this.#revealInTree.reveal(unique);
		}
		// Load both in parallel but await completion to avoid race conditions
		await Promise.all([this.loadDefinition(version), this.loadDirectives()]);
	}

	/**
	 * Opens an unsaved draft for a new node policy. The server builds it: a complete policy starts
	 * as a copy of what the node gets today (a policy further up the content tree, or the Frontend
	 * policy), so saving it unedited changes no header; an extending policy starts empty, since it
	 * inherits everything. Nothing is persisted until save(); the draft has the empty id, so the
	 * server assigns one then.
	 */
	async #loadNew(contentKey: string, culture: string | null, inheritance: CspPolicyInheritance) {
		const version = ++this.#loadVersion;
		this.#inherited = undefined;
		this.#policyId = null;
		this.#allowNavigateAway = false;
		this.#state.update({ loading: true, error: undefined, isNew: true, definition: null, persistedDefinition: null });

		const [{ data: draft, error }] = await Promise.all([
			this.#cspDefinitionContext.getDraft(contentKey, culture, inheritance),
			this.loadDirectives(),
		]);

		if (version !== this.#loadVersion) {
			return;
		}

		// The server refuses (400) a draft that couldn't be saved: a stale or hand-typed URL whose
		// content was deleted or trashed, whose culture isn't a language, or which already has a
		// policy. Shown now rather than as a failed save. Anything else is a failed request.
		if (!draft) {
			const refused = UmbApiError.isUmbApiError(error) && error.status === 400;
			const term = refused ? 'cspManagerNodePolicy_createUnavailable' : 'cspManagerNodePolicy_draftLoadFailed';
			this.#state.update({ loading: false, error: new UmbError(this.#localize.term(term)) });
			return;
		}

		this.#state.update({
			definition: draft,
			persistedDefinition: null,
			loading: false,
			isNew: true,
			error: undefined,
		});
	}

	getIsBackOffice(): boolean {
		return this.getPolicyType() === CspConstants.policyTypes.backoffice;
	}

	async loadDefinition(version = this.#loadVersion) {
		this.#state.update({ loading: true, error: undefined });
		this.#allowNavigateAway = false;
		const { data, error } =
			this.#policyId && !isGlobalPolicyId(this.#policyId)
				? await this.#cspDefinitionContext.loadById(this.#policyId)
				: await this.#cspDefinitionContext.load(this.getIsBackOffice());

		if (version !== this.#loadVersion) {
			return;
		}

		if (error) {
			this.#state.update({ loading: false, error });
		} else if (data) {
			this.#state.update({
				definition: data,
				persistedDefinition: structuredClone(data),
				loading: false,
				error: undefined,
			});
		} else {
			this.#state.update({ loading: false, error: undefined });
		}
	}

	async loadDirectives() {
		const { data, error } = await this.#cspDirectivesContext.load();

		if (error) {
			this.#state.update({ error });
		} else if (data) {
			this.#state.update({ availableDirectives: data, error: undefined });
		}
	}

	private _validateDefinition(definition: CspApiDefinition): UmbError | undefined {
		// CSP host and keyword matching is case-insensitive, and the server rejects case
		// variants as duplicates, so compare case-insensitively here too. The server also trims
		// surrounding whitespace before comparing, so do the same. The cause carries the
		// sources exactly as typed so each offending row can be highlighted.
		const counts = new Map<string, number>();
		for (const { source } of definition.sources) {
			const key = source.trim().toLowerCase();
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}

		const duplicates = definition.sources
			.map(({ source }) => source)
			.filter((source) => (counts.get(source.trim().toLowerCase()) ?? 0) > 1);

		if (duplicates.length > 0) {
			return new UmbError('Duplicate source names found', { cause: [...new Set(duplicates)] });
		}
	}

	updateDefinition(definition: CspApiDefinition) {
		const error = this._validateDefinition(definition);
		if (error) {
			this.#state.update({ definition, error });
		} else {
			this.#state.update({
				definition,
				error: undefined,
			});
		}
	}

	async save(): Promise<{
		success: boolean;
		error?: UmbError | UmbApiError | UmbCancelError | Error | undefined;
	}> {
		const currentState = this.#state.getValue();

		if (!currentState.definition) {
			return { success: false, error: new Error('No definition to save') };
		}

		const { data, error } = await this.#cspDefinitionContext.save(currentState.definition);

		if (error) {
			return { success: false, error };
		}

		if (currentState.isNew && data) {
			// First save of a draft: the server created the policy and assigned its id. Show it in
			// the tree and swap the create route for its edit route.
			this.#policyId = data.id;
			this.#allowNavigateAway = true;
			this.#state.update({
				definition: data,
				persistedDefinition: structuredClone(data),
				isNew: false,
				error: undefined,
			});
			this.#reloadNodePoliciesInTree();
			history.replaceState(null, '', cspEditPolicyPath(data.id));
			return { success: true };
		}

		// Update persisted to match current after successful save
		this.#state.update({
			persistedDefinition: structuredClone(currentState.definition),
			error: undefined,
		});

		// The tree marks inactive node policies, so it has to follow an Enabled change.
		if (this.isNodePolicy()) {
			this.#reloadNodePoliciesInTree();
		}

		return { success: true };
	}

	#reloadNodePoliciesInTree() {
		reloadNodePoliciesInTree(this.#actionEventContext);
	}

	getDefinition(): CspApiDefinition | null {
		return this.#state.getValue().definition;
	}

	isLoading(): boolean {
		return this.#state.getValue().loading;
	}

	/**
	 * Check if there are unsaved changes by comparing current and persisted definitions
	 * Uses JSON string comparison for deep equality check
	 */
	hasUnsavedChanges(): boolean {
		const state = this.#state.getValue();
		// An unsaved draft is all unsaved changes.
		if (state.isNew) {
			return state.definition !== null;
		}
		if (!state.definition || !state.persistedDefinition) {
			return false;
		}
		return JSON.stringify(state.definition) !== JSON.stringify(state.persistedDefinition);
	}

	getAvailableDirectives(): string[] {
		return this.#state.getValue().availableDirectives;
	}

	/**
	 * Check if the workspace is about to navigate away from the current route
	 */
	#checkWillNavigateAway(newUrl: string | URL): boolean {
		if (newUrl instanceof URL) {
			newUrl = newUrl.href;
		}
		return !newUrl.includes(this.routes.getActiveLocalPath());
	}

	/**
	 * Handle navigation events to show discard changes modal
	 */
	#onWillNavigate = async (e: CustomEvent) => {
		const newUrl = e.detail.url;

		if (this.#allowNavigateAway) {
			return true;
		}

		if (this.#checkWillNavigateAway(newUrl) && this.hasUnsavedChanges()) {
			e.preventDefault();

			try {
				await umbOpenModal(this, UMB_DISCARD_CHANGES_MODAL);
				this.#allowNavigateAway = true;
				history.pushState({}, '', e.detail.url);
				return true;
			} catch {
				return false;
			}
		}

		return true;
	};

	#onDefinitionSaved = (e: CustomEvent<{ unique: string }>) => {
		if (e.detail.unique === this.#policyId) {
			this.loadDefinition();
		}
	};

	/**
	 * The policy shown here was deleted from its tree menu: there is nothing left to edit, so go to
	 * the Frontend policy without asking about unsaved changes.
	 */
	#onEntityDeleted = (event: UmbEntityDeletedEvent) => {
		if (!this.#policyId || event.getUnique() !== this.#policyId) return;
		if (event.getEntityType() !== CspConstants.workspace.entityType) return;

		this.#allowNavigateAway = true;
		history.pushState(null, '', cspEditPolicyPath(CspConstants.policyTypes.frontend.value));
	};

	override destroy(): void {
		window.removeEventListener('willchangestate', this.#onWillNavigate);
		window.removeEventListener('csp:definition-saved', this.#onDefinitionSaved as EventListener);
		this.#actionEventContext?.removeEventListener(UmbEntityDeletedEvent.TYPE, this.#onEntityDeleted as EventListener);
		super.destroy();
	}
}

export const UMB_CSP_MANAGER_WORKSPACE_CONTEXT = new UmbContextToken<UmbCspManagerWorkspaceContext>(
	'UmbWorkspaceContext',
	'csp-manager.workspace'
);

export { UmbCspManagerWorkspaceContext as api };
export default UmbCspManagerWorkspaceContext;
