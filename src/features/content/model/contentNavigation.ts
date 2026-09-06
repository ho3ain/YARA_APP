import { Routes } from "@/src/navigation";
import { navigationRef } from "@/src/navigation/navigationRef";

/**
 * Opening the content flow from anywhere in the app.
 *
 * Content is a Root-level full-screen stack (`Root.Content`), mounted in the same phase as
 * `Root.Progress`, so a slot in the treatment tab, a card in Today or a journey step all
 * reach it through this one module rather than each writing its own `navigate` call. That
 * matters for the back stack specifically: an article opened from Today must return to
 * Today, and an article opened from a journey step must return to that journey — which only
 * happens if the flow is pushed through the real navigator instead of being simulated with a
 * local state swap.
 *
 * Each function below spells out its screen name and params literally, against
 * `ContentStackParamList`, because that is what makes "a route that is not mounted" a compile
 * error rather than a runtime surprise. The one exception Today needs — pushing a screen onto
 * the stack it already belongs to — stays inside the flow's own screens, which hold a typed
 * `navigation` object and use `push` instead.
 */
export function openForYou(): void {
  navigationRef.navigate(Routes.Root.Content, { screen: Routes.Content.ForYou });
}

export function openArticle(articleId: string): void {
  navigationRef.navigate(Routes.Root.Content, {
    screen: Routes.Content.Article,
    params: { articleId },
  });
}

export function openSaved(): void {
  navigationRef.navigate(Routes.Root.Content, { screen: Routes.Content.Saved });
}

export function openJourneys(): void {
  navigationRef.navigate(Routes.Root.Content, { screen: Routes.Content.Journeys });
}

export function openJourney(journeyId: string): void {
  navigationRef.navigate(Routes.Root.Content, {
    screen: Routes.Content.Journey,
    params: { journeyId },
  });
}
