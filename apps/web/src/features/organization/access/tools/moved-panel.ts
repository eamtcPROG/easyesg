import { advisorAccessRoute, monitorAccessRoute, ROUTES, withQuery } from '@/lib/routes';
import { ACCESS_PANEL, ACCESS_RELATIONSHIP_PARAM, panelQuery, readAccessPanel } from './access-panel';

/**
 * Where an address from before S-16's views were apart leads now (project owner, 21 Dec 2026, task 289: *links in
 * notices already sent keep working*). Until then every dialogue opened over the one screen, and a notice in a
 * colleague's centre or an email still says `/organization/users?panel=review&relationship=…`; the views' own addresses
 * are what the api raises since.
 *
 * **`null` for a dialogue *People* still opens**, and for an address naming none. A review and the access code lead to
 * their tab with the dialogue open; a change and a revocation to the page of the relationship they name, and to its tab
 * where they name none. A naming names a report request and not whose it is, so it leads to the tab, whose rows do.
 */
export const movedPanelHref = (params: Pick<URLSearchParams, 'get'>): string | null => {
  const panel = readAccessPanel(params);
  const relationshipId = params.get(ACCESS_RELATIONSHIP_PARAM) || null;

  switch (panel) {
    case ACCESS_PANEL.REVIEW:
      return withQuery(ROUTES.ORGANIZATION_ADVISORS, panelQuery(panel, relationshipId));
    case ACCESS_PANEL.CODE:
      return withQuery(ROUTES.ORGANIZATION_ADVISORS, panelQuery(panel));
    case ACCESS_PANEL.CHANGE:
    case ACCESS_PANEL.REVOKE:
      return relationshipId === null
        ? ROUTES.ORGANIZATION_ADVISORS
        : advisorAccessRoute({ relationshipId, query: panelQuery(panel) });
    case ACCESS_PANEL.MONITOR_REVIEW:
      return withQuery(ROUTES.ORGANIZATION_MONITORING, panelQuery(panel, relationshipId));
    case ACCESS_PANEL.MONITOR_REVOKE:
      return relationshipId === null
        ? ROUTES.ORGANIZATION_MONITORING
        : monitorAccessRoute({ relationshipId, query: panelQuery(panel) });
    case ACCESS_PANEL.MONITOR_NAME:
    case ACCESS_PANEL.MONITOR_UNNAME:
      return ROUTES.ORGANIZATION_MONITORING;
    default:
      return null;
  }
};
