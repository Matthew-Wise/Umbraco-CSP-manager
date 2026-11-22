import { html, nothing, type TemplateResult } from '@umbraco-cms/backoffice/external/lit';
import type { UmbLocalizationController } from '@umbraco-cms/backoffice/localization-api';
import type { CspApiDefinition } from '@/api';
import { CspConstants } from '@/constants';
import { nodePolicyLabel } from '@/node-policy-label';
import { cspEditPolicyPath } from '@/paths';

/**
 * A resolved policy (`Definitions/effective`, `Definitions/inherited`) that combines a policy with
 * the policies extending it isn't one stored policy: the server gives it the empty id, so that it
 * can't be saved over one of them.
 */
const isCombined = (resolved: CspApiDefinition): boolean => resolved.id === CspConstants.nodePolicy.newId;

/**
 * Says which policy a resolved policy comes from (the server names the most specific one that
 * applies), with a link to it when it is one stored policy and not the one that is already open.
 * Content names are user content: text bindings only.
 */
export function renderPolicyOrigin(
	localize: Pick<UmbLocalizationController, 'term'>,
	resolved: CspApiDefinition,
	openPolicyId: string | null | undefined,
): TemplateResult {
	const openPolicy = (id: string) =>
		id === openPolicyId
			? nothing
			: html`
					<uui-button
						look="secondary"
						compact
						href=${cspEditPolicyPath(id)}
						label=${localize.term('cspManagerEffective_openPolicy')}></uui-button>
				`;

	if (!resolved.contentKey) {
		return html`
			<span>${localize.term('cspManagerEffective_fromFrontend')}</span>
			${openPolicy(CspConstants.policyTypes.frontend.value)}
		`;
	}

	const label = nodePolicyLabel(localize, resolved);
	const combined = isCombined(resolved);

	return html`
		<span>${localize.term(combined ? 'cspManagerEffective_fromCombined' : 'cspManagerEffective_fromNode', label)}</span>
		${combined ? nothing : openPolicy(resolved.id)}
	`;
}
