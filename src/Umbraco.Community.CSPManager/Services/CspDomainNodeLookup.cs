using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.Entities;
using Umbraco.Cms.Core.Services;

namespace Umbraco.Community.CSPManager.Services;

/// <summary>
/// Reads the content nodes node policies belong to: whether a node exists, its name, and for nodes
/// with at least one hostname (non-wildcard domain) in Culture and Hostnames, those hostnames.
/// </summary>
/// <remarks>
/// Policies are keyed on the node rather than on a hostname: Umbraco doesn't persist a key for
/// domains (<c>IDomain.Key</c> is a new <see cref="Guid"/> on every load), hostnames usually differ
/// per environment, and a multilingual site has one hostname per culture on the same node. A node
/// key is stable across restarts, environments (uSync) and hostname renames.
/// Any content node can have a policy; the hostnames are only shown to say where it applies.
/// Not cached: it serves backoffice requests and saves only, which are rare.
/// </remarks>
internal sealed class CspDomainNodeLookup
{
	private readonly IDomainService _domainService;
	private readonly IEntityService _entityService;

	public CspDomainNodeLookup(IDomainService domainService, IEntityService entityService)
	{
		_domainService = domainService;
		_entityService = entityService;
	}

	/// <summary>
	/// Gets every node with a hostname, ordered by the sort order of its first hostname.
	/// </summary>
	public async Task<IReadOnlyList<DomainNode>> GetDomainNodesAsync()
	{
		var domains = UsableDomains(await _domainService.GetAllAsync(includeWildcards: false)).ToList();
		if (domains.Count == 0)
		{
			return [];
		}

		var nodeIds = domains.Select(d => d.RootContentId!.Value).Distinct().ToArray();
		var nodes = _entityService.GetAll(UmbracoObjectTypes.Document, nodeIds)
			.Where(IsUsable)
			.ToDictionary(e => e.Id);

		// GroupBy keeps the order of each group's first element, so the result follows the first hostname.
		return [.. domains
			.GroupBy(d => d.RootContentId!.Value)
			.Where(g => nodes.ContainsKey(g.Key))
			.Select(g => ToDomainNode(nodes[g.Key], g))];
	}

	/// <summary>
	/// Gets the node with the given key, or <c>null</c> when it doesn't exist, is in the recycle bin
	/// or has no hostname.
	/// </summary>
	public async Task<DomainNode?> GetDomainNodeAsync(Guid contentKey)
	{
		var domains = UsableDomains(await _domainService.GetAssignedDomainsAsync(contentKey, includeWildcards: false)).ToList();
		if (domains.Count == 0)
		{
			return null;
		}

		var node = _entityService.Get(contentKey, UmbracoObjectTypes.Document);
		return node is not null && IsUsable(node) ? ToDomainNode(node, domains) : null;
	}

	/// <summary>
	/// Gets the hostnames assigned to a node, without looking at the node itself: for a caller
	/// that already knows the node exists and isn't in the recycle bin.
	/// </summary>
	public async Task<IReadOnlyList<DomainName>> GetHostnamesAsync(Guid contentKey)
		=> [.. UsableDomains(await _domainService.GetAssignedDomainsAsync(contentKey, includeWildcards: false)).Select(ToDomainName)];

	/// <summary>
	/// Whether a node policy can apply to the node: it exists, isn't in the recycle bin and has a hostname.
	/// </summary>
	public async Task<bool> HasHostnameAsync(Guid contentKey)
		=> await GetDomainNodeAsync(contentKey) is not null;

	/// <summary>
	/// Whether a policy can be created for the node: it exists and isn't in the recycle bin.
	/// </summary>
	public bool Exists(Guid contentKey)
		=> _entityService.Get(contentKey, UmbracoObjectTypes.Document) is { } node && IsUsable(node);

	/// <summary>
	/// Gets the name and state of content nodes, keyed by content key. A node that doesn't exist
	/// (e.g. for an orphaned policy whose node was deleted) is left out.
	/// </summary>
	public IReadOnlyDictionary<Guid, ContentNode> GetContentNodes(IEnumerable<Guid> contentKeys)
	{
		var keys = contentKeys.Distinct().ToArray();
		return keys.Length == 0
			? new Dictionary<Guid, ContentNode>()
			: _entityService.GetAll(UmbracoObjectTypes.Document, keys)
				.ToDictionary(e => e.Key, e => new ContentNode(e.Name, IsUsable(e)));
	}

	/// <summary>
	/// Gets the position in the content tree of content nodes, keyed by content key: the node's own
	/// sort order and icon, and its ancestors from the top of the content tree down to its parent.
	/// A node that doesn't exist or is in the recycle bin is left out: its policy applies to nothing,
	/// so it has no place in the tree.
	/// </summary>
	/// <remarks>Two queries, whatever the number of nodes: one for the nodes, one for all their ancestors.</remarks>
	public IReadOnlyDictionary<Guid, ContentTreePosition> GetTreePositions(IEnumerable<Guid> contentKeys)
	{
		var keys = contentKeys.Distinct().ToArray();
		if (keys.Length == 0)
		{
			return new Dictionary<Guid, ContentTreePosition>();
		}

		var nodes = _entityService.GetAll(UmbracoObjectTypes.Document, keys).Where(IsUsable).ToList();
		var ancestorIds = nodes.ToDictionary(n => n.Key, AncestorIds);
		var allAncestorIds = ancestorIds.Values.SelectMany(ids => ids).Distinct().ToArray();
		var ancestors = allAncestorIds.Length == 0
			? new Dictionary<int, IEntitySlim>()
			: _entityService.GetAll(UmbracoObjectTypes.Document, allAncestorIds).ToDictionary(e => e.Id);

		return nodes.ToDictionary(
			n => n.Key,
			n => new ContentTreePosition(
				n.SortOrder,
				Icon(n),
				[.. ancestorIds[n.Key]
					.Select(id => ancestors.GetValueOrDefault(id))
					.OfType<IEntitySlim>()
					.Select(a => new ContentTreeNode(a.Key, a.Name ?? string.Empty, a.SortOrder, Icon(a)))]));
	}

	// The ids in a node's path ("-1,1053,1060,1072"), top first, without the content root and the node itself.
	private static int[] AncestorIds(IEntitySlim node)
		=> [.. node.Path
			.Split(',', StringSplitOptions.RemoveEmptyEntries)
			.Select(part => int.TryParse(part, out var id) ? id : -1)
			.Where(id => id > 0 && id != node.Id)];

	private static string? Icon(IEntitySlim node) => (node as IContentEntitySlim)?.ContentTypeIcon;

	// Umbraco keeps a node's domains while it is in the recycle bin, but never routes a request to it.
	private static bool IsUsable(IEntitySlim node) => !node.Trashed;

	private static IEnumerable<IDomain> UsableDomains(IEnumerable<IDomain> domains)
		=> domains
			.Where(d => d.RootContentId.HasValue && !string.IsNullOrWhiteSpace(d.DomainName))
			.OrderBy(d => d.SortOrder);

	private static DomainNode ToDomainNode(IEntitySlim node, IEnumerable<IDomain> domains)
		=> new(node.Key, node.Name ?? string.Empty, [.. domains.Select(ToDomainName)]);

	private static DomainName ToDomainName(IDomain domain) => new(domain.DomainName, domain.LanguageIsoCode);

	internal sealed record DomainNode(Guid Key, string Name, IReadOnlyList<DomainName> Domains);

	internal sealed record DomainName(string Name, string? Culture);

	/// <summary>A content node a policy belongs to. A node that isn't usable is never served, so its policy applies to nothing.</summary>
	internal sealed record ContentNode(string? Name, bool IsUsable);

	/// <summary>Where a content node sits in the content tree: its sort order, its icon and its ancestors, top first.</summary>
	internal sealed record ContentTreePosition(int SortOrder, string? Icon, IReadOnlyList<ContentTreeNode> Ancestors);

	/// <summary>A content node on the way to a node with a policy.</summary>
	internal sealed record ContentTreeNode(Guid Key, string Name, int SortOrder, string? Icon);
}
