namespace Umbraco.Community.CSPManager.Models.Api;

/// <summary>
/// Summary of a node policy, as listed under the Frontend policy in the backoffice tree, where it
/// sits at the place of its content node in the content tree.
/// </summary>
public sealed class CspApiNodePolicy
{
	/// <summary>
	/// Gets or sets the id of the node policy.
	/// </summary>
	public Guid Id { get; set; }

	/// <summary>
	/// Gets or sets the key of the content node the policy belongs to.
	/// </summary>
	public Guid ContentKey { get; set; }

	/// <summary>
	/// Gets or sets the name of the content node, or <c>null</c> when the node no longer exists.
	/// </summary>
	public string? ContentName { get; set; }

	/// <summary>
	/// Gets or sets the culture (ISO code) the policy is for, or <c>null</c> for the node's policy for
	/// all cultures.
	/// </summary>
	public string? Culture { get; set; }

	/// <summary>
	/// Gets or sets whether the policy is complete or adds its sources to the policy it inherits.
	/// </summary>
	public CspPolicyInheritance Inheritance { get; set; }

	/// <summary>
	/// Gets or sets whether the policy also applies to the pages below its node.
	/// </summary>
	public CspPolicyScope AppliesTo { get; set; }

	/// <summary>
	/// Gets or sets a value indicating whether the policy is enabled.
	/// </summary>
	public bool Enabled { get; set; }

	/// <summary>
	/// Gets or sets a value indicating whether the policy is orphaned: its node was deleted or is in
	/// the recycle bin, or its culture is no longer one of the site's languages. An orphaned policy
	/// has no effect on any request; it is kept so it comes back into use when the node is restored
	/// or the language is added again, and can be deleted.
	/// </summary>
	public bool IsOrphaned { get; set; }

	/// <summary>
	/// Gets or sets the content node's sort order among its siblings in the content tree, or
	/// <c>null</c> when the node no longer exists or is in the recycle bin.
	/// </summary>
	public int? ContentSortOrder { get; set; }

	/// <summary>
	/// Gets or sets the icon of the content node's document type, or <c>null</c> when it has none or
	/// the node no longer exists.
	/// </summary>
	public string? ContentIcon { get; set; }

	/// <summary>
	/// Gets or sets the content nodes above the policy's node, from the top of the content tree down
	/// to its parent. Empty for a node at the top of the content tree, and for an orphaned policy
	/// whose node was deleted or is in the recycle bin.
	/// </summary>
	public List<CspApiContentAncestor> Ancestors { get; set; } = [];
}
