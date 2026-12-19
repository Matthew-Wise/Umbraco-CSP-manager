import { UmbEntityActionBase, UmbEntityDeletedEvent } from '@umbraco-cms/backoffice/entity-action';
import { UMB_ACTION_EVENT_CONTEXT } from '@umbraco-cms/backoffice/action';
import { umbConfirmModal } from '@umbraco-cms/backoffice/modal';
import { UMB_NOTIFICATION_CONTEXT } from '@umbraco-cms/backoffice/notification';
import { UmbLocalizationController } from '@umbraco-cms/backoffice/localization-api';
import { html } from '@umbraco-cms/backoffice/external/lit';
import { isGlobalPolicyId } from '@/constants';
import { nodePolicyLabel } from '@/node-policy-label';
import { UmbCspDefinitionRepository } from '../repository/csp-definition.repository.js';
import { reloadNodePoliciesInTree } from '../tree/reload-node-policies.js';

/**
 * "Delete..." on a node policy in the tree, where content has it too. The two global policies
 * can't be deleted: the manifest's condition keeps the action off them.
 */
export class UmbDeleteNodePolicyEntityAction extends UmbEntityActionBase<never> {
	#localize = new UmbLocalizationController(this);

	override async execute() {
		const { unique, entityType } = this.args;
		if (!unique || isGlobalPolicyId(unique)) return;

		const repository = new UmbCspDefinitionRepository(this);
		const { data: definition } = await repository.getById(unique);
		if (!definition) return;

		const label = nodePolicyLabel(this.#localize, definition);

		const confirmed = await umbConfirmModal(this, {
			headline: this.#localize.term('cspManagerNodePolicy_deleteConfirmHeadline'),
			// A TemplateResult, not a string: umbConfirmModal renders string content as HTML, and the
			// content name is user content. The text binding escapes it.
			content: html`${this.#localize.term('cspManagerNodePolicy_deleteConfirmContent', label)}`,
			color: 'danger',
			confirmLabel: '#general_delete',
		})
			.then(() => true)
			.catch(() => false);
		if (!confirmed) return;

		const { error } = await repository.delete(unique);
		const notificationContext = await this.getContext(UMB_NOTIFICATION_CONTEXT);

		if (error) {
			notificationContext?.peek('danger', {
				data: {
					headline: this.#localize.term('cspManagerNodePolicy_deleteFailedHeadline'),
					message: error.message || this.#localize.term('cspManagerNodePolicy_deleteFailedMessage'),
				},
			});
			return;
		}

		const actionEventContext = await this.getContext(UMB_ACTION_EVENT_CONTEXT);
		reloadNodePoliciesInTree(actionEventContext);
		// The workspace listens for this: when it shows the deleted policy it moves to Frontend.
		actionEventContext?.dispatchEvent(new UmbEntityDeletedEvent({ unique, entityType }));

		notificationContext?.peek('positive', {
			data: {
				headline: this.#localize.term('cspManagerNodePolicy_deletedHeadline'),
				message: this.#localize.term('cspManagerNodePolicy_deletedMessage', label),
			},
		});
	}
}

export { UmbDeleteNodePolicyEntityAction as api };
