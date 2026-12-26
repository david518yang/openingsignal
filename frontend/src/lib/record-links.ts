import { isNoLinkUrl } from "@/lib/customer-source-links";

/**
 * Is this link a page that prints the address of a filing: a public record, a copy of one, a property
 * page or a map? A home lead links to none of them: the state filing of a home bakery names the home.
 * Same rule as the backend (`scripts/lib/record_links.py`).
 */
const GOVERNMENT_HOSTS: readonly RegExp[] = [
  /\.(?:gov|mil)$/,
  /(?:^|\.)[a-z]{2}\.us$/,
  /(?:^|\.)(?:cityof|countyof|townof|villageof|boroughof|parishof)[\w-]*\.[a-z]+$/,
  /(?:^|\.)[\w-]{2,}gov\.[a-z]+$/,
  /(?:^|\.)(?:bizfileonline|liquorpermits?|licensesearch)\.\w+$/,
];

const RECORD_HOSTS: readonly string[] = [
  // Cities and counties on another kind of domain
  "lacity.org", "ggcity.org", "kerncounty.com", "lagunabeachcity.net", "vomny.org", "myfcph.org", "hamilton-co.org",
  // Record platforms
  "accela.com", "arcgis.com", "citizenserve.com", "civicclerk.com", "govqa.us", "hdlgov.com", "justfoia.com",
  "legistar.com", "mygovernmentonline.org", "nextrequest.com", "opengov.com", "smartgovcommunity.com",
  "socrata.com", "tylerhost.net", "tylertech.com", "viewpointcloud.com", "viewpointcloud.io",
  "myfloridalicense.com", "sunbiz.org", "wvabca.com", "salicenseeexport.blob.core.windows.net",
  // Inspection lists
  "healthinspections.us", "myhealthdepartment.com", "cdpehs.com", "getchangesignal.com", "kitchenchecked.com",
  "mehkofinder.com", "restauranthealthinspections.org",
  // Copies of company, court and licence records
  "ohio-corp.com", "northcarolinacorp.com", "docketalarm.com", "justia.com", "unicourt.com", "trademarkia.com",
  "opencorporates.com", "pennsylvaniacompanysearch.com", "dnb.com", "zoominfo.com", "opengovus.com",
  "companiesus.com", "bbb.org", "yellowpages.com", "pourwire.com", "liquorlicensesearch.com",
  // Property pages, people pages and maps
  "zillow.com", "redfin.com", "trulia.com", "realtor.com", "loopnet.com", "crexi.com", "rent.com",
  "apartments.com", "homes.com", "propertyshark.com", "rehold.com", "intelius.com", "spokeo.com",
  "whitepages.com", "mapquest.com", "maps.apple.com",
];

const LINK = /(?:https?:)?\/\/[^\s"'<>)\]]+/gi;

const decoded = (link: string): string => {
  try {
    return decodeURIComponent(link);
  } catch {
    return link;
  }
};

function isRecordPage(link: string): boolean {
  try {
    const host = new URL(link, "https://site.invalid").hostname.toLowerCase();

    return isNoLinkUrl(`https://${host}`) || GOVERNMENT_HOSTS.some((government) => government.test(host)) ||
      RECORD_HOSTS.some((known) => host === known || host.endsWith(`.${known}`));
  } catch {
    // Not readable, so it does not go out.
    return true;
  }
}

/** One link. An archive copy or a redirect holds the record's own link inside. */
export function isRecordLink(link: string): boolean {
  const text = decoded(link.trim());
  const starts = Array.from(text.matchAll(/https?:\/\//gi), (start) => start.index);

  if (starts.length === 0 && text.startsWith("//")) return isRecordPage(text);

  return starts.some((start) => isRecordPage(text.slice(start)));
}

/** The text without such links. The words stay. */
export const withoutRecordLinks = (text: string): string =>
  text.replace(LINK, (link) => (isRecordLink(link) ? "" : link));
