import { CspConstants } from '@/constants';

/**
 * Signs on the icon of a node policy in the tree, from the flags the tree data source gives it. The
 * icon itself is the content's, as in the Content tree; the signs say what kind of policy it is.
 * The tree shows the two weightiest; hovering lists them all.
 */
export const manifests: Array<UmbExtensionManifest> = [
	{
		type: 'entitySign',
		kind: 'icon',
		alias: `${CspConstants.alias}.EntitySign.NodePolicy.Inactive`,
		name: 'Switched Off Node Policy Entity Sign',
		forEntityTypes: [CspConstants.workspace.entityType],
		forEntityFlags: [CspConstants.flags.inactive],
		weight: 1000,
		meta: {
			iconName: CspConstants.signs.inactive,
			label: '#cspManagerNodePolicy_signInactive',
		},
	},
	{
		type: 'entitySign',
		kind: 'icon',
		alias: `${CspConstants.alias}.EntitySign.NodePolicy.Complete`,
		name: 'Complete Node Policy Entity Sign',
		forEntityTypes: [CspConstants.workspace.entityType],
		forEntityFlags: [CspConstants.flags.complete],
		weight: 500,
		meta: {
			iconName: CspConstants.signs.complete,
			label: '#cspManagerNodePolicy_signComplete',
		},
	},
	{
		type: 'entitySign',
		kind: 'icon',
		alias: `${CspConstants.alias}.EntitySign.NodePolicy.Extend`,
		name: 'Inherit And Add Node Policy Entity Sign',
		forEntityTypes: [CspConstants.workspace.entityType],
		forEntityFlags: [CspConstants.flags.extend],
		weight: 500,
		meta: {
			iconName: CspConstants.signs.extend,
			label: '#cspManagerNodePolicy_signExtend',
		},
	},
	{
		type: 'entitySign',
		kind: 'icon',
		alias: `${CspConstants.alias}.EntitySign.NodePolicy.NodeOnly`,
		name: 'This Content Only Node Policy Entity Sign',
		forEntityTypes: [CspConstants.workspace.entityType],
		forEntityFlags: [CspConstants.flags.nodeOnly],
		weight: 100,
		meta: {
			iconName: CspConstants.signs.nodeOnly,
			label: '#cspManagerNodePolicy_signNodeOnly',
		},
	},
];
