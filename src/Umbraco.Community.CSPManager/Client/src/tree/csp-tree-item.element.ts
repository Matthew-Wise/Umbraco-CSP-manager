import { css, customElement, property } from '@umbraco-cms/backoffice/external/lit';
import { UmbTreeItemElementBase } from '@umbraco-cms/backoffice/tree';
import type { CspTreeItemModel } from './tree-data-source.js';

/**
 * The CSP Manager tree item. The default one, except that an item without effect is faded, as
 * Umbraco fades an unpublished page in the Content tree: content without a policy of its own (only
 * on the way to one) and a policy that is switched off. What kind of policy an item is shows as
 * signs on its icon (`entity-signs/manifest.ts`).
 */
@customElement('umb-csp-tree-item')
export class UmbCspTreeItemElement extends UmbTreeItemElementBase<CspTreeItemModel> {
	/** Reflected, as it only changes styling. */
	@property({ type: Boolean, reflect: true })
	muted = false;

	protected override _extractFlags(item: CspTreeItemModel | undefined): void {
		super._extractFlags(item);
		this.muted = item?.muted === true;
	}

	static override styles = [
		...UmbTreeItemElementBase.styles,
		css`
			:host([muted]) [slot='label'],
			:host([muted]) umb-icon {
				opacity: 0.6;
			}
		`,
	];
}

export { UmbCspTreeItemElement as element };

declare global {
	interface HTMLElementTagNameMap {
		'umb-csp-tree-item': UmbCspTreeItemElement;
	}
}
