using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Composing;
using Umbraco.Cms.Core.Events;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.Services;
using Umbraco.Community.CSPManager.Models;
using Umbraco.Community.CSPManager.Services;
using uSync.BackOffice;
using Directives = Umbraco.Community.CSPManager.Constants.Directives;

namespace Umbraco.Community.CSPManager.TestSite.SampleSites;

/// <summary>
/// Development only: gives the two sample sites (imported by uSync) the policies they are built to
/// show, once per database. See the test site's README for what each policy demonstrates.
/// </summary>
/// <remarks>
/// Runs at startup and after every uSync import, because a fresh database gets the sample content from
/// uSync's first-boot import. It seeds nothing until all the sample content exists, and nothing if
/// any node policy exists already, so it never overwrites policies you made yourself. It records that
/// it ran, so deleting the policies (as the Playwright tests do) doesn't bring them back. To seed them
/// again, delete the <c>CspManager.TestSite.SamplePolicies</c> row from <c>umbracoKeyValue</c>, or
/// start from a new database. Turn it off with <c>TestSite:SeedSamplePolicies: false</c>.
/// </remarks>
public sealed class SamplePolicySeeder(
	IRuntimeState runtimeState,
	IHostEnvironment hostEnvironment,
	IConfiguration configuration,
	IKeyValueService keyValueService,
	ICspService cspService,
	ILogger<SamplePolicySeeder> logger)
	: INotificationAsyncHandler<UmbracoApplicationStartedNotification>,
		INotificationAsyncHandler<uSyncImportCompletedNotification>
{
	private const string SeededKey = "CspManager.TestSite.SamplePolicies";
	private static readonly SemaphoreSlim Lock = new(1, 1);

	public Task HandleAsync(UmbracoApplicationStartedNotification notification, CancellationToken cancellationToken)
		=> SeedAsync(cancellationToken);

	public Task HandleAsync(uSyncImportCompletedNotification notification, CancellationToken cancellationToken)
		=> SeedAsync(cancellationToken);

	private async Task SeedAsync(CancellationToken cancellationToken)
	{
		if (!hostEnvironment.IsDevelopment()
			|| runtimeState.Level != RuntimeLevel.Run
			|| !configuration.GetValue("TestSite:SeedSamplePolicies", true))
		{
			return;
		}

		await Lock.WaitAsync(cancellationToken);
		try
		{
			if (keyValueService.GetValue(SeededKey) is not null)
			{
				return;
			}

			foreach (Guid key in SampleContent.All)
			{
				if (!await cspService.ContentNodeExistsAsync(key, cancellationToken))
				{
					// Not imported yet: try again after the next uSync import or restart.
					return;
				}
			}

			if ((await cspService.GetAllNodePoliciesAsync(cancellationToken)).Count > 0)
			{
				logger.LogInformation("Node policies already exist: not seeding the sample site policies");
				keyValueService.SetValue(SeededKey, "skipped");
				return;
			}

			await SaveFrontendPolicyAsync(cancellationToken);
			foreach (CspDefinition policy in SamplePolicies.NodePolicies())
			{
				await cspService.SaveCspDefinitionAsync(policy, cancellationToken);
			}

			keyValueService.SetValue(SeededKey, DateTime.UtcNow.ToString("O"));
			logger.LogInformation("Seeded the CSP policies of the two sample sites");
		}
		finally
		{
			Lock.Release();
		}
	}

	private async Task SaveFrontendPolicyAsync(CancellationToken cancellationToken)
	{
		CspDefinition frontend = await cspService.GetCspDefinitionAsync(isBackOfficeRequest: false, cancellationToken);
		if (frontend.Enabled || frontend.Sources.Count > 0)
		{
			return; // Someone has configured it already.
		}

		frontend.Enabled = true;
		frontend.Sources = SamplePolicies.FrontendSources(frontend.Id);
		await cspService.SaveCspDefinitionAsync(frontend, cancellationToken);
	}
}

/// <summary>The content of the two sample sites, by the keys uSync gives them.</summary>
public static class SampleContent
{
	/// <summary>Nordlys Coffee Roasters: English (<c>en-US</c>) and Danish (<c>da-DK</c>).</summary>
	public static readonly Guid NordlysHome = new("d5b611b3-3e43-4d54-9201-81500c01babf");

	/// <summary>The V60 brewing guide, the one coffee page with a YouTube video.</summary>
	public static readonly Guid NordlysV60Article = new("b4c3f307-a22b-42d6-9c75-b8b774fd0338");

	/// <summary>Harbourside Live: English only, on its own hostnames.</summary>
	public static readonly Guid HarboursideHome = new("33e96d3e-cc88-4023-b822-d3931fa61b96");

	/// <summary>The venues section: every venue page below it has a map.</summary>
	public static readonly Guid HarboursideVenues = new("ace12e5a-4b41-4760-80a8-0a31de6427a7");

	/// <summary>The tickets page, the one page with the Stripe checkout.</summary>
	public static readonly Guid HarboursideTickets = new("673f9b28-9a25-4eb4-ab25-ff551bd585dc");

	public static readonly IReadOnlyList<Guid> All =
		[NordlysHome, NordlysV60Article, HarboursideHome, HarboursideVenues, HarboursideTickets];
}

/// <summary>The policies the sample sites are built to show, one per policy level.</summary>
public static class SamplePolicies
{
	public const string DanishCulture = "da-DK";

	/// <summary>The global Frontend policy: a strict baseline for content without a node policy.</summary>
	public static List<CspDefinitionSource> FrontendSources(Guid id) =>
	[
		Source(id, "'self'", Directives.DefaultSource, Directives.ImageSource, Directives.BaseUri, Directives.FormAction, Directives.FrameAncestors),
		Source(id, "data:", Directives.ImageSource),
		Source(id, "'none'", Directives.ObjectSource),
	];

	public static IEnumerable<CspDefinition> NodePolicies()
	{
		// 1. Nordlys, all cultures, complete: Google Fonts and Google Analytics on every page.
		yield return Complete(SampleContent.NordlysHome, culture: null, id =>
		[
			Source(id, "'self'", Directives.DefaultSource, Directives.ScriptSource, Directives.StyleSource, Directives.ImageSource,
				Directives.FontSource, Directives.ConnectSource, Directives.BaseUri, Directives.FormAction, Directives.FrameAncestors),
			Source(id, "https://fonts.googleapis.com", Directives.StyleSource),
			Source(id, "https://fonts.gstatic.com", Directives.FontSource),
			Source(id, "https://*.googletagmanager.com", Directives.ScriptSource, Directives.ImageSource, Directives.ConnectSource),
			Source(id, "https://*.google-analytics.com", Directives.ImageSource, Directives.ConnectSource),
			Source(id, "https://*.analytics.google.com", Directives.ConnectSource),
			Source(id, "data:", Directives.ImageSource),
			Source(id, "'none'", Directives.ObjectSource),
		]);

		// 2. Nordlys, Danish only, complete: the Danish site uses Plausible instead of Google Analytics,
		//    so its policy replaces the one for all cultures and allows no Google Analytics hosts.
		yield return Complete(SampleContent.NordlysHome, DanishCulture, id =>
		[
			Source(id, "'self'", Directives.DefaultSource, Directives.ScriptSource, Directives.StyleSource, Directives.ImageSource,
				Directives.FontSource, Directives.ConnectSource, Directives.BaseUri, Directives.FormAction, Directives.FrameAncestors),
			Source(id, "https://fonts.googleapis.com", Directives.StyleSource),
			Source(id, "https://fonts.gstatic.com", Directives.FontSource),
			Source(id, "https://plausible.io", Directives.ScriptSource, Directives.ConnectSource),
			Source(id, "data:", Directives.ImageSource),
			Source(id, "'none'", Directives.ObjectSource),
		]);

		// 3. The V60 article, all cultures, inherit and add, this page only: the YouTube video. In each
		//    language it adds to that language's site policy.
		yield return Extend(SampleContent.NordlysV60Article, CspPolicyScope.NodeOnly, id =>
		[
			Source(id, "https://www.youtube-nocookie.com", Directives.FrameSource),
		]);

		// 4. Harbourside, complete: strict. Nothing third party, no framing.
		yield return Complete(SampleContent.HarboursideHome, culture: null, id =>
		[
			Source(id, "'self'", Directives.DefaultSource, Directives.ImageSource, Directives.BaseUri, Directives.FormAction),
			Source(id, "data:", Directives.ImageSource),
			Source(id, "'none'", Directives.ObjectSource, Directives.FrameAncestors),
		]);

		// 5. Venues, inherit and add, this page and the pages below it: the OpenStreetMap embed on each venue.
		yield return Extend(SampleContent.HarboursideVenues, CspPolicyScope.Descendants, id =>
		[
			Source(id, "https://www.openstreetmap.org", Directives.FrameSource),
		]);

		// 6. Tickets, inherit and add, this page only: Stripe.js and its frames (Stripe's integration security guide).
		yield return Extend(SampleContent.HarboursideTickets, CspPolicyScope.NodeOnly, id =>
		[
			Source(id, "https://js.stripe.com", Directives.ScriptSource, Directives.FrameSource),
			Source(id, "https://*.js.stripe.com", Directives.ScriptSource, Directives.FrameSource),
			Source(id, "https://hooks.stripe.com", Directives.FrameSource),
			Source(id, "https://api.stripe.com", Directives.ConnectSource),
		]);
	}

	private static CspDefinition Complete(Guid contentKey, string? culture, Func<Guid, List<CspDefinitionSource>> sources)
		=> Create(contentKey, culture, CspPolicyInheritance.Replace, CspPolicyScope.Descendants, sources);

	private static CspDefinition Extend(Guid contentKey, CspPolicyScope appliesTo, Func<Guid, List<CspDefinitionSource>> sources)
		=> Create(contentKey, culture: null, CspPolicyInheritance.Extend, appliesTo, sources);

	private static CspDefinition Create(
		Guid contentKey,
		string? culture,
		CspPolicyInheritance inheritance,
		CspPolicyScope appliesTo,
		Func<Guid, List<CspDefinitionSource>> sources)
	{
		var id = Guid.NewGuid();
		return new CspDefinition
		{
			Id = id,
			Enabled = true,
			ContentKey = contentKey,
			Culture = culture,
			Inheritance = inheritance,
			AppliesTo = appliesTo,
			UpgradeInsecureRequests = inheritance == CspPolicyInheritance.Replace,
			Sources = sources(id),
		};
	}

	private static CspDefinitionSource Source(Guid definitionId, string source, params string[] directives)
		=> new() { DefinitionId = definitionId, Source = source, Directives = [.. directives] };
}

public sealed class SamplePolicyComposer : IComposer
{
	public void Compose(IUmbracoBuilder builder)
	{
		builder.AddNotificationAsyncHandler<UmbracoApplicationStartedNotification, SamplePolicySeeder>();
		builder.AddNotificationAsyncHandler<uSyncImportCompletedNotification, SamplePolicySeeder>();
	}
}
