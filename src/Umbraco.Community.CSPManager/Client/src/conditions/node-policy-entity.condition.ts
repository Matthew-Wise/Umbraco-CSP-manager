import type { UmbControllerHost } from '@umbraco-cms/backoffice/controller-api';
import type { UmbConditionConfigBase, UmbConditionControllerArguments, UmbExtensionCondition } from '@umbraco-cms/backoffice/extension-api';
import { UmbConditionBase } from '@umbraco-cms/backoffice/extension-registry';
import { UMB_ENTITY_CONTEXT } from '@umbraco-cms/backoffice/entity';
import { isGlobalPolicyId } from '@/constants';

/**
 * Permits an extension on a node policy, not on the two global policies. For extensions of an
 * entity (a tree item's actions), where there is no workspace to ask: Umbraco's own
 * `Umb.Condition.Entity.Unique` can match the global ids but not "any other".
 */
export class UmbCspNodePolicyEntityCondition
	extends UmbConditionBase<UmbConditionConfigBase>
	implements UmbExtensionCondition
{
	constructor(host: UmbControllerHost, args: UmbConditionControllerArguments<UmbConditionConfigBase>) {
		super(host, args);

		this.consumeContext(UMB_ENTITY_CONTEXT, (context) => {
			this.observe(
				context?.unique,
				(unique) => (this.permitted = !!unique && !isGlobalPolicyId(unique)),
				'cspNodePolicyEntityCondition',
			);
		});
	}
}

export { UmbCspNodePolicyEntityCondition as api };
