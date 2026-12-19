namespace Umbraco.Community.CSPManager.Models.Api;

/// <summary>
/// A content node above the node of a node policy, so the backoffice can place the policy where its
/// content sits in the content tree.
/// </summary>
public sealed class CspApiContentAncestor
{
	/// <summary>
	/// Gets or sets the key of the content node.
	/// </summary>
	public Guid ContentKey { get; set; }

	/// <summary>
	/// Gets or sets the name of the content node.
	/// </summary>
	public string ContentName { get; set; } = string.Empty;

	/// <summary>
	/// Gets or sets the node's sort order among its siblings in the content tree.
	/// </summary>
	public int SortOrder { get; set; }

	/// <summary>
	/// Gets or sets the icon of the node's document type, or <c>null</c> when it has none.
	/// </summary>
	public string? Icon { get; set; }
}
