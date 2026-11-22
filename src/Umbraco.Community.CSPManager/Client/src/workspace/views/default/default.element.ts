import { css, customElement, html, nothing, state, when } from '@umbraco-cms/backoffice/external/lit';
import { UmbLitElement } from '@umbraco-cms/backoffice/lit-element';
import { UMB_MODAL_MANAGER_CONTEXT } from '@umbraco-cms/backoffice/modal';
import type { UmbModalManagerContext } from '@umbraco-cms/backoffice/modal';
import { UMB_NOTIFICATION_CONTEXT } from '@umbraco-cms/backoffice/notification';
import type { UmbNotificationContext } from '@umbraco-cms/backoffice/notification';
import { UMB_APP_LANGUAGE_CONTEXT } from '@umbraco-cms/backoffice/language';
import { CspPolicyScope, type CspApiDefinition, type CspApiDefinitionSource } from '@/api';
import { cultureLabel } from '@/node-policy-label';
import { documentEditPath } from '@/paths';
import {
	UmbCspManagerWorkspaceContext,
	UMB_CSP_MANAGER_WORKSPACE_CONTEXT,
	type WorkspaceState,
} from '../../context/workspace.context.js';
import { renderPolicyOrigin } from '../policy-origin.js';
import type { UUIInputElement } from '@umbraco-cms/backoffice/external/uui';

@customElement('umb-csp-default-view')
export class UmbCspDefaultViewElement extends UmbLitElement {
	#workspaceContext?: UmbCspManagerWorkspaceContext;
	#modalManager?: UmbModalManagerContext;
	#notificationContext?: UmbNotificationContext;
	// The request the shown inherited policy is from. The workspace hands out the same one for a policy.
	#inheritedRequest?: Promise<CspApiDefinition | undefined>;

	@state()
	private _workspaceState: WorkspaceState = {
		definition: null,
		persistedDefinition: null,
		availableDirectives: [],
		loading: true,
	};

	@state()
	private _invalidSources: Array<string> = [];

	@state()
	private _isNodePolicy = false;

	/** An "inherit and add" policy: only its sources and its on/off switch are its own. */
	@state()
	private _isExtending = false;

	/** What an "inherit and add" policy adds to: its sources are shown locked, below the policy's own. */
	@state()
	private _inherited?: CspApiDefinition;

	@state()
	private _inheritedLoading = false;

	/** On a site with one language a policy for all cultures inherits the same for every request. */
	@state()
	private _hasSeveralLanguages = false;

	@state()
	private _expandedSources = new Set<number>();

	@state()
	private _focusSourceIndex?: number;

	constructor() {
		super();

		this.consumeContext(UMB_CSP_MANAGER_WORKSPACE_CONTEXT, (context) => {
			if (!context) return;

			this.#workspaceContext = context;

			this.observe(context.state, (state) => {
				this._workspaceState = state;
				this._isNodePolicy = context.isNodePolicy();
				this._isExtending = context.isExtending();
				if (state.error) {
					this._invalidSources = (state.error.cause as string[] | undefined) ?? [];
				} else {
					this._invalidSources = [];
				}
				this.#loadInherited();
			});
		});

		// The languages the backoffice has already loaded.
		this.consumeContext(UMB_APP_LANGUAGE_CONTEXT, (context) => {
			this.observe(context?.languages, (languages) => (this._hasSeveralLanguages = (languages?.length ?? 0) > 1));
		});

		this.consumeContext(UMB_MODAL_MANAGER_CONTEXT, (context) => {
			this.#modalManager = context;
		});

		this.consumeContext(UMB_NOTIFICATION_CONTEXT, (context) => {
			this.#notificationContext = context;
		});
	}

	// Only an "inherit and add" policy that applies to something has inherited sources to show.
	// Not while another policy is loading: the definition is still the previous one then.
	async #loadInherited() {
		const { definition, loading } = this._workspaceState;
		const request =
			!loading && this._isExtending && !definition?.isOrphaned ? this.#workspaceContext?.getInherited() : undefined;
		if (request === this.#inheritedRequest) return;

		this.#inheritedRequest = request;
		this._inherited = undefined;
		this._inheritedLoading = request !== undefined;
		if (!request) return;

		const inherited = await request;
		if (request !== this.#inheritedRequest) return;

		this._inherited = inherited;
		this._inheritedLoading = false;
	}

	private _toggleSourceExpansion(index: number) {
		if (this._expandedSources.has(index)) {
			this._expandedSources.delete(index);
		} else {
			this._expandedSources.add(index);
		}
		// Trigger reactive update
		this._expandedSources = new Set(this._expandedSources);
		this._focusSourceIndex = index;
	}

	// Expansion is tracked by row index, so inserting or removing a row has to move the
	// indices after it, or the open state ends up on the wrong rows.
	private _shiftExpandedSources(fromIndex: number, offset: 1 | -1) {
		const shifted = new Set<number>();
		for (const index of this._expandedSources) {
			if (index < fromIndex) {
				shifted.add(index);
			} else if (offset === 1 || index > fromIndex) {
				shifted.add(index + offset);
			}
		}
		this._expandedSources = shifted;
	}

	override updated(changedProperties: Map<string | number | symbol, unknown>) {
		super.updated(changedProperties);
		if (changedProperties.has('_focusSourceIndex') && this._focusSourceIndex !== undefined) {
			const input = this.shadowRoot?.querySelector<UUIInputElement>(`#source-input-${this._focusSourceIndex}`);
			if (input) {
				input.focus();
			}
		}
	}

	private _toggleDirective(sourceIndex: number, directive: string) {
		if (!this._workspaceState.definition) return;

		const sources = [...this._workspaceState.definition.sources];
		const source = { ...sources[sourceIndex] };

		if (source.directives.includes(directive)) {
			source.directives = source.directives.filter((d) => d !== directive);
		} else {
			source.directives = [...source.directives, directive];
		}

		sources[sourceIndex] = source;

		const updatedDefinition = {
			...this._workspaceState.definition,
			sources,
		};

		this.#workspaceContext?.updateDefinition(updatedDefinition);
	}

	private _hasError(source: CspApiDefinitionSource): boolean {
		return this._invalidSources.includes(source.source);
	}

	private _updateSourceName(sourceIndex: number, newName: string) {
		if (!this._workspaceState.definition) return;

		const sources = [...this._workspaceState.definition.sources];
		sources[sourceIndex] = {
			...sources[sourceIndex],
			source: newName,
		};

		const updatedDefinition = {
			...this._workspaceState.definition,
			sources,
		};

		this.#workspaceContext?.updateDefinition(updatedDefinition);
	}

	private _handleCopySource(source: CspApiDefinitionSource, sourceIndex: number) {
		if (!this._workspaceState.definition) {
			return;
		}

		// Copy the directive selection onto a new, empty source and open it for editing.
		// Deriving a name (e.g. appending "_copy") produces a value that is never a valid CSP source.
		const newSource: CspApiDefinitionSource = {
			definitionId: this._workspaceState.definition.id,
			source: '',
			directives: [...source.directives],
		};

		// Insert the copied source right after the current one
		const sources = [...this._workspaceState.definition.sources];
		sources.splice(sourceIndex + 1, 0, newSource);

		const updatedDefinition = {
			...this._workspaceState.definition,
			sources,
		};

		this.#workspaceContext?.updateDefinition(updatedDefinition);

		// Open the new row (rather than toggling it) so it is always ready for its source value.
		const newIndex = sourceIndex + 1;
		this._shiftExpandedSources(newIndex, 1);
		this._expandedSources = new Set([...this._expandedSources, newIndex]);
		this._focusSourceIndex = newIndex;

		this.#notificationContext?.peek('positive', {
			data: {
				headline: 'Source Copied',
				message: `Directives from "${source.source || '(empty)'}" copied to a new source. Enter a source value.`,
			},
		});
	}

	private async _handleDeleteSource(source: CspApiDefinitionSource) {
		if (!this._workspaceState.definition || !this.#modalManager) return;

		const modalContext = this.#modalManager.open(this, 'Umb.Modal.Confirm', {
			data: {
				headline: 'Delete Source',
				content: `Are you sure you want to delete source "${source.source || '(empty)'}"?`,
				confirmLabel: 'Delete',
				color: 'danger',
			},
		});

		try {
			await modalContext?.onSubmit();

			// If we reach here, the user confirmed
			const deletedIndex = this._workspaceState.definition.sources.indexOf(source);
			const updatedDefinition = {
				...this._workspaceState.definition,
				sources: this._workspaceState.definition.sources.filter((s) => s !== source),
			};

			this.#workspaceContext?.updateDefinition(updatedDefinition);

			if (deletedIndex !== -1) {
				this._shiftExpandedSources(deletedIndex, -1);
			}

			// Show success toast
			this.#notificationContext?.peek('danger', {
				data: {
					headline: 'Source Deleted',
					message: `Source "${source.source || '(empty)'}" has been deleted successfully.`,
				},
			});
		} catch {
			// User cancelled or modal was closed
		}
	}

	private _handleAddSource() {
		if (!this._workspaceState.definition) return;

		const newSource: CspApiDefinitionSource = {
			definitionId: this._workspaceState.definition.id,
			source: '',
			directives: [],
		};

		const updatedDefinition = {
			...this._workspaceState.definition,
			sources: [...this._workspaceState.definition.sources, newSource],
		};

		this._toggleSourceExpansion(updatedDefinition.sources.length - 1);

		this.#workspaceContext?.updateDefinition(updatedDefinition);
	}

	private _updateUpgradeInsecureRequests(value: boolean) {
		if (!this._workspaceState.definition) return;

		const updatedDefinition = {
			...this._workspaceState.definition,
			upgradeInsecureRequests: value,
		};

		this.#workspaceContext?.updateDefinition(updatedDefinition);
	}

	// What the policy is for (the content node, culture, kind and reach) and, when the node has
	// hostnames, those. An orphaned policy says why it does nothing instead. Text bindings only.
	private _renderNodeInfo() {
		const definition = this._workspaceState.definition!;
		// A deleted node has no name; there is nothing to link to then.
		const nodeExists = !!definition.contentName && !!definition.contentKey;

		return html`
			<uui-box
				class="node-info"
				data-mark="csp-node-info"
				headline=${this.localize.term('cspManagerNodePolicy_nodeInfoHeadline')}>
				<div class="node-info-content">
					${definition.isOrphaned
						? html`<p data-mark="csp-node-orphaned">${this.localize.term('cspManagerNodePolicy_orphanedPolicyInfo')}</p>`
						: html`
								<dl>
									<dt>${this.localize.term('cspManagerNodePolicy_cultureLabel')}</dt>
									<dd data-mark="csp-node-culture">${cultureLabel(this.localize, definition.culture)}</dd>
									<dt>${this.localize.term('cspManagerNodePolicy_inheritanceLabel')}</dt>
									<dd data-mark="csp-node-inheritance">
										${this.localize.term(
											this._isExtending
												? 'cspManagerNodePolicy_inheritanceExtend'
												: 'cspManagerNodePolicy_inheritanceReplace',
										)}
									</dd>
									<dt>${this.localize.term('cspManagerNodePolicy_appliesToLabel')}</dt>
									<dd data-mark="csp-node-applies-to">
										${this.localize.term(
											definition.appliesTo === CspPolicyScope.NODE_ONLY
												? 'cspManagerNodePolicy_appliesToNodeOnly'
												: 'cspManagerNodePolicy_appliesToDescendants',
										)}
									</dd>
									${definition.domains.length > 0
										? html`
												<dt>${this.localize.term('cspManagerNodePolicy_hostnamesLabel')}</dt>
												<dd>
													<ul data-mark="csp-node-hostnames">
														${definition.domains.map((domain) => html`<li>${domain.name}</li>`)}
													</ul>
												</dd>
											`
										: ''}
								</dl>
							`}
					${nodeExists
						? html`
								<uui-button
									look="secondary"
									href=${documentEditPath(definition.contentKey!)}
									label=${this.localize.term('cspManagerNodePolicy_openContent')}>
									<uui-icon name="icon-document"></uui-icon>
									${this.localize.term('cspManagerNodePolicy_openContent')}
								</uui-button>
							`
						: ''}
				</div>
			</uui-box>
		`;
	}

	override render() {
		if (this._workspaceState.loading) {
			return html`<uui-loader></uui-loader>`;
		}

		if (!this._workspaceState.definition) {
			return html`<div>${this._workspaceState.error?.message ?? this.localize.term('cspManager_noDefinition')}</div>`;
		}

		return html`
			${this._isNodePolicy ? this._renderNodeInfo() : ''}
			${this._isExtending ? '' : this._renderDirectives()}
			<uui-box headline="Sources">
				<p data-mark="csp-sources-intro">
					${this._isExtending
						? this.localize.term('cspManagerNodePolicy_extendSourcesIntro')
						: 'Manage CSP sources and their directives. Each source defines what content can be loaded and which CSP directives apply to it.'}
				</p>
				${this._renderSources()}
			</uui-box>
			${this._renderInherited()}
		`;
	}

	// The sources an "inherit and add" policy adds to. Read-only: they belong to other policies.
	private _renderInherited() {
		const definition = this._workspaceState.definition;
		if (!this._isExtending || !definition || definition.isOrphaned) {
			return nothing;
		}

		return html`
			<uui-box
				data-mark="csp-inherited-sources"
				headline=${this.localize.term('cspManagerNodePolicy_inheritedHeadline')}>
				<p>${this.localize.term('cspManagerNodePolicy_inheritedIntro')}</p>
				${this._renderInheritedSources(definition)}
			</uui-box>
		`;
	}

	private _renderInheritedSources(definition: CspApiDefinition) {
		if (this._inheritedLoading) {
			return html`<uui-loader></uui-loader>`;
		}

		const inherited = this._inherited;
		if (!inherited) {
			return html`<p class="note">${this.localize.term('cspManagerNodePolicy_inheritedLoadFailed')}</p>`;
		}

		return html`
			<div class="inherited-from" data-mark="csp-inherited-from">
				<strong>${this.localize.term('cspManagerNodePolicy_inheritedFromLabel')}</strong>
				${renderPolicyOrigin(this.localize, inherited, this.#workspaceContext?.getUnique())}
			</div>
			${!definition.culture && this._hasSeveralLanguages
				? html`<p class="note" data-mark="csp-inherited-default-language">
						${this.localize.term('cspManagerNodePolicy_inheritedDefaultLanguage')}
					</p>`
				: nothing}
			${inherited.enabled
				? nothing
				: html`<p class="note" data-mark="csp-inherited-switched-off">
						${this.localize.term('cspManagerNodePolicy_inheritedSwitchedOff')}
					</p>`}
			${inherited.sources.length === 0
				? html`<div class="empty-state"><p>${this.localize.term('cspManagerNodePolicy_inheritedEmpty')}</p></div>`
				: inherited.sources.map(
						(source) => html`
							<div class="source-item" data-mark="csp-inherited-source">
								<div class="source-header locked">
									<uui-icon name="icon-lock" class="lock-icon"></uui-icon>
									<div class="source-header-content">
										<h4>${source.source}</h4>
										<span class="source-summary">${source.directives.join(', ')}</span>
									</div>
									<uui-tag look="secondary">${this.localize.term('cspManagerNodePolicy_inheritedLocked')}</uui-tag>
								</div>
							</div>
						`,
					)}
		`;
	}

	// upgrade-insecure-requests belongs to a complete policy: an extending one takes it from its base.
	private _renderDirectives() {
		if (!this._workspaceState.definition) return '';

		return html`
			<uui-box headline="Directives">
				<uui-form-layout-item>
					<uui-label slot="label" for="insecure-requests">Upgrade Insecure Requests</uui-label>
					<span slot="description">
						Automatically Converts urls from http to https for links, images, javascript, css, etc.
					</span>
					<div class="setting-control">
						<uui-toggle
							id="insecure-requests"
							.checked=${this._workspaceState.definition.upgradeInsecureRequests}
							.disabled=${!this._workspaceState.definition.enabled}
							label="${this._workspaceState.definition.upgradeInsecureRequests ? 'Enabled' : 'Disabled'}"
							@change=${(e: Event) => this._updateUpgradeInsecureRequests((e.target as HTMLInputElement).checked)}>
							${this._workspaceState.definition.upgradeInsecureRequests ? 'Enabled' : 'Disabled'}
						</uui-toggle>
					</div>
				</uui-form-layout-item>
			</uui-box>
		`;
	}

	private _renderSources() {
		if (!this._workspaceState.definition) return '';

		return html`
				${this._workspaceState.definition.sources.length === 0
					? html`
							<div class="empty-state">
								<p>No sources configured yet. Add a source to get started.</p>
							</div>
					  `
					: html`
							${this._workspaceState.definition.sources.map(
								(source, index) => html`
									<div class="source-item">
										<div class="source-header" @click=${() => this._toggleSourceExpansion(index)}>
											<div class="source-header-content">
												<h4>
													${when(this._hasError(source), () => html`<uui-icon name="icon-alert"></uui-icon>`)}
													${source.source || '(empty source)'}
												</h4>
												<span class="source-summary"
													>${source.directives.length} directive${source.directives.length !== 1 ? 's' : ''}</span
												>
											</div>
											<div class="source-header-actions">
												<uui-action-bar>
													<uui-button
														look="outline"
														color="default"
														type="button"
														label="Copy"
														@click=${(e: Event) => {
															e.stopPropagation();
															this._handleCopySource(source, index);
														}}>
														<uui-icon name="copy"></uui-icon>
													</uui-button>
													<uui-button
														look="outline"
														color="danger"
														type="button"
														label="Delete"
														@click=${(e: Event) => {
															e.stopPropagation();
															this._handleDeleteSource(source);
														}}>
														<uui-icon name="delete"></uui-icon>
													</uui-button>
												</uui-action-bar>
												<uui-symbol-expand .open=${this._expandedSources.has(index)} class="expand-icon">
												</uui-symbol-expand>
											</div>
										</div>

										<div class="source-content" ?hidden=${!this._expandedSources.has(index)}>
											<div class="source-fields">
												<uui-form-layout-item class="source-name-item">
													<uui-label slot="label" for="#source-input-${index}">Source</uui-label>
													<span slot="description"
														>The URL or pattern for this CSP source. e.g., 'self', https://example.com,
														*.example.com</span
													>
													<uui-input
														id="source-input-${index}"
														label="CSP Source"
														.value=${source.source || ''}
														@input=${(e: Event) => this._updateSourceName(index, (e.target as HTMLInputElement).value)}
														.error=${this._hasError(source)}
														error-message="Duplicate source name"
														placeholder="">
													</uui-input>
												</uui-form-layout-item>

												<uui-form-layout-item>
													<uui-label slot="label">CSP Directives</uui-label>
													<span slot="description"
														>Select which Content Security Policy directives this source applies to</span
													>
													<div class="directives-grid">
														${this._workspaceState.availableDirectives.map(
															(directive) => html`
																<uui-checkbox
																	.checked=${source.directives.includes(directive)}
																	@change=${() => this._toggleDirective(index, directive)}
																	label=${directive}>
																	${directive}
																</uui-checkbox>
															`
														)}
													</div>
												</uui-form-layout-item>
											</div>
										</div>
									</div>
								`
							)}
					  `}

				<uui-button
					label="Add Source"
					look="primary"
					style="margin-top: var(--uui-size-space-4)"
					@click=${this._handleAddSource}>
					<uui-icon name="add"></uui-icon>
					Add Source
				</uui-button>
		`;
	}

	static styles = [
		css`
			.node-info-content {
				display: flex;
				align-items: flex-start;
				justify-content: space-between;
				gap: var(--uui-size-space-4);
			}

			.node-info-content dl {
				flex: 1;
				display: grid;
				grid-template-columns: max-content 1fr;
				gap: var(--uui-size-space-2) var(--uui-size-space-5);
				margin: 0;
			}

			.node-info-content dt {
				color: var(--uui-color-text-alt);
			}

			.node-info-content dd {
				margin: 0;
			}

			.node-info-content ul {
				margin: 0;
				padding: 0;
				list-style: none;
			}

			.node-info-content p {
				margin: 0;
				flex: 1;
				color: var(--uui-color-text-alt);
			}

			:host {
				display: block;
				padding: var(--uui-size-layout-1);
			}
			uui-box {
				margin-bottom: var(--uui-size-layout-1);
			}

			.empty-state {
				text-align: center;
				padding: var(--uui-size-space-6);
				color: var(--uui-color-text-alt);
			}

			.source-item {
				margin-bottom: var(--uui-size-space-4);
				border: 1px solid var(--uui-color-border);
				border-radius: var(--uui-border-radius);
				overflow: hidden;
			}

			.source-header {
				display: flex;
				justify-content: space-between;
				align-items: center;
				padding: var(--uui-size-space-4);
				background-color: var(--uui-color-surface-alt);
				cursor: pointer;
				transition: background-color 0.2s ease;
			}

			.source-header:hover {
				background-color: var(--uui-color-surface-emphasis);
			}

			.source-header.locked {
				justify-content: flex-start;
				gap: var(--uui-size-space-4);
				cursor: default;
				color: var(--uui-color-text-alt);
			}

			.source-header.locked:hover {
				background-color: var(--uui-color-surface-alt);
			}

			.lock-icon {
				flex: none;
			}

			.inherited-from {
				display: flex;
				align-items: center;
				gap: var(--uui-size-space-4);
				margin-bottom: var(--uui-size-space-4);
			}

			.note {
				margin-top: 0;
				padding: var(--uui-size-space-3) var(--uui-size-space-4);
				border-radius: var(--uui-border-radius);
				background-color: var(--uui-color-surface-alt);
			}

			.source-header-content {
				display: flex;
				flex-direction: column;
				gap: var(--uui-size-space-1);
				flex: 1;
			}

			.source-header h4 {
				margin: 0;
				font-size: 1rem;
				font-weight: 600;
				--uui-icon-color: var(--uui-color-danger);
			}

			.source-summary {
				font-size: 0.875rem;
				color: var(--uui-color-text-alt);
			}

			.source-header-actions {
				display: flex;
				align-items: center;
				gap: var(--uui-size-space-3);
			}

			uui-action-bar {
				--uui-action-bar-background: transparent;
				margin-right: var(--uui-size-space-2);
			}

			.expand-icon {
				--uui-symbol-expand-size: 1.25rem;
				color: currentColor;
			}

			.source-content {
				padding: var(--uui-size-space-4);
				border-top: 1px solid var(--uui-color-border);
				background-color: var(--uui-color-surface);
			}

			.source-content[hidden] {
				display: none !important;
			}

			.source-fields {
				display: grid;
				gap: var(--uui-size-space-5);
			}

			.directives-grid {
				display: grid;
				grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
				gap: var(--uui-size-space-3);
				margin-top: var(--uui-size-space-2);
			}

			.directives-grid uui-checkbox {
				white-space: nowrap;
			}
		`,
	];
}

export default UmbCspDefaultViewElement;

declare global {
	interface HTMLElementTagNameMap {
		'umb-csp-default-view': UmbCspDefaultViewElement;
	}
}
