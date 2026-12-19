import { CspConstants } from '@/constants';

export const manifests: Array<UmbExtensionManifest> = [
	{
		type: 'entityAction',
		kind: 'default',
		alias: 'Umbraco.Community.CSPManager.EntityAction.Import',
		name: 'Import CSP Entity Action',
		api: () => import('./import-csp.action.js'),
		forEntityTypes: [CspConstants.entityTypes.cspPolicy],
		weight: 900,
		meta: {
			icon: 'icon-download-alt',
			label: 'Import...',
		},
	},
	{
		type: 'entityAction',
		kind: 'default',
		alias: CspConstants.nodePolicy.addEntityActionAlias,
		name: 'Add Node Policy Entity Action',
		api: () => import('./add-node-policy.action.js'),
		forEntityTypes: [CspConstants.entityTypes.cspPolicy],
		// Above Import (900), so on Frontend this is the inline action and Import sits in the "..." menu.
		// Back Office doesn't get this action, so Import stays inline there.
		weight: 1000,
		meta: {
			icon: 'icon-add',
			label: '#cspManagerNodePolicy_addAction',
		},
		conditions: [
			{
				alias: CspConstants.umbraco.conditions.entityUnique,
				match: CspConstants.policyTypes.frontend.value,
			},
		],
	},
	{
		type: 'entityAction',
		kind: 'default',
		alias: CspConstants.nodePolicy.addForContentEntityActionAlias,
		name: 'Add Node Policy For Content Entity Action',
		api: () => import('./add-node-policy-for-content.action.js'),
		// A greyed content node in the tree: it has no policy for all cultures yet.
		forEntityTypes: [CspConstants.entityTypes.cspContentNode],
		meta: {
			icon: 'icon-add',
			label: '#cspManagerNodePolicy_addAction',
		},
	},
	{
		type: 'entityAction',
		kind: 'default',
		alias: CspConstants.nodePolicy.deleteEntityActionAlias,
		name: 'Delete Node Policy Entity Action',
		api: () => import('./delete-node-policy.action.js'),
		forEntityTypes: [CspConstants.entityTypes.cspPolicy],
		// Below Import (900): last in the menu, as Delete is on content.
		weight: 100,
		meta: {
			icon: 'icon-trash',
			label: '#actions_delete',
			// It asks before deleting: the label gets the "…" Umbraco's own Delete has.
			additionalOptions: true,
		},
		conditions: [{ alias: CspConstants.nodePolicy.entityConditionAlias }],
	},
];
