"use client";

import { ExternalLink } from "lucide-react";
import { 
  SiInstagram, 
  SiFacebook, 
  SiYelp,
  SiTiktok,
  SiX,
  SiDoordash,
  SiUbereats,
  SiGrubhub 
} from "react-icons/si";
import { Globe, Newspaper } from "lucide-react";

interface SocialMediaLink {
  url?: string | null;
  handle?: string;
  score?: number;
}

interface WebPresenceEvidence {
  social_media?: {
    instagram?: SocialMediaLink | null;
    facebook?: SocialMediaLink | null;
    tiktok?: SocialMediaLink | null;
    twitter?: SocialMediaLink | null;
    yelp?: SocialMediaLink | null;
  };
  official_website?: {
    url?: string | null;
    title?: string;
  } | null;
  news_articles?: Array<{
    url: string;
    title: string;
    outlet: string;
    snippet?: string;
  }>;
  delivery_apps?: Array<{
    platform: string;
    url: string;
  }>;
}

interface WebPresenceSectionProps {
  evidence?: WebPresenceEvidence;
}

/**
 * Validates if a URL is valid and not empty/null/undefined
 */
const isValidUrl = (url: string | null | undefined): url is string => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  // Check for valid URL format (must start with http:// or https://)
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Checks if a social media link has a valid URL
 */
const hasValidSocialLink = (link: SocialMediaLink | null | undefined): link is SocialMediaLink & { url: string } => {
  return !!link && isValidUrl(link.url);
};

const DeliveryIcon = ({ platform }: { platform: string }) => {
  switch (platform.toLowerCase()) {
    case 'doordash':
      return <SiDoordash className="w-4 h-4 text-red-500" />;
    case 'ubereats':
      return <SiUbereats className="w-4 h-4 text-green-600" />;
    case 'grubhub':
      return <SiGrubhub className="w-4 h-4 text-orange-500" />;
    default:
      return <Globe className="w-4 h-4 text-gray-500" />;
  }
};

const SocialIcon = ({ platform }: { platform: string }) => {
  switch (platform.toLowerCase()) {
    case 'instagram':
      return <SiInstagram className="w-4 h-4" />;
    case 'facebook':
      return <SiFacebook className="w-4 h-4" />;
    case 'yelp':
      return <SiYelp className="w-4 h-4" />;
    case 'tiktok':
      return <SiTiktok className="w-4 h-4" />;
    case 'twitter':
      return <SiX className="w-4 h-4" />;
    default:
      return <Globe className="w-4 h-4" />;
  }
};

export function WebPresenceSection({ evidence }: WebPresenceSectionProps) {
  const social = evidence?.social_media;
  const website = evidence?.official_website;
  const news = evidence?.news_articles || [];
  const delivery = evidence?.delivery_apps || [];
  
  // Validate each social link individually
  const validInstagram = hasValidSocialLink(social?.instagram);
  const validFacebook = hasValidSocialLink(social?.facebook);
  const validYelp = hasValidSocialLink(social?.yelp);
  const validTiktok = hasValidSocialLink(social?.tiktok);
  const validTwitter = hasValidSocialLink(social?.twitter);
  const validWebsite = website && isValidUrl(website.url);
  
  // Filter delivery apps to only include valid URLs
  const validDeliveryApps = delivery.filter(app => isValidUrl(app.url));
  
  // Check if we have ANY valid data to display
  const hasValidSocialMedia = validInstagram || validFacebook || validYelp || validTiktok || validTwitter;
  const hasAnyValidData = 
    hasValidSocialMedia ||
    validWebsite ||
    news.length > 0 ||
    validDeliveryApps.length > 0;

  // Don't render section at all if no valid data
  if (!hasAnyValidData) {
    return null;
  }

  return (
    <div className="space-y-3 pl-2">
      {/* Social Media Links - only render section if at least one valid link */}
      {hasValidSocialMedia && (
        <div className="flex flex-wrap gap-2">
          {validInstagram && social?.instagram && (
            <a
              href={social.instagram.url!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="instagram" />
              {social.instagram.handle || "Instagram"}
            </a>
          )}
          
          {validFacebook && social?.facebook && (
            <a
              href={social.facebook.url!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="facebook" />
              {social.facebook.handle || "Facebook"}
            </a>
          )}

          {validYelp && social?.yelp && (
            <a
              href={social.yelp.url!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="yelp" />
              Yelp
            </a>
          )}

          {validTiktok && social?.tiktok && (
            <a
              href={social.tiktok.url!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-black text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="tiktok" />
              {social.tiktok.handle || "TikTok"}
            </a>
          )}

          {validTwitter && social?.twitter && (
            <a
              href={social.twitter.url!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-400 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="twitter" />
              {social.twitter.handle || "Twitter"}
            </a>
          )}
        </div>
      )}

      {/* Official Website - only render if URL is valid */}
      {validWebsite && website && (
        <div className="pt-1">
          <a
            href={website.url!}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-700 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity w-fit"
          >
            <Globe className="w-4 h-4" />
            {(() => {
              try {
                const url = new URL(website.url!);
                return url.hostname.replace(/^www\./, '');
              } catch {
                return 'Website';
              }
            })()}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* Delivery Apps - only render valid URLs */}
      {validDeliveryApps.length > 0 && (
        <div className="pt-1">
          <p className="text-xs text-gray-500 mb-1.5">Available on:</p>
          <div className="flex flex-wrap gap-2">
            {validDeliveryApps.map((app, idx) => (
              <a
                key={idx}
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded-md text-xs text-gray-700 transition-colors"
              >
                <DeliveryIcon platform={app.platform} />
                <span className="capitalize">{app.platform}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* News Articles */}
      {news.length > 0 && (
        <div className="pt-1">
          <p className="text-xs text-gray-500 mb-1.5 flex items-center gap-1">
            <Newspaper className="w-3 h-3" />
            Press Coverage
          </p>
          <div className="space-y-1.5">
            {news.slice(0, 3).map((article, idx) => (
              <a
                key={idx}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-2 bg-amber-50 border border-amber-100 rounded-lg hover:bg-amber-100 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-900 line-clamp-2">
                      {article.title}
                    </p>
                    {article.snippet && (
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                        {article.snippet}
                      </p>
                    )}
                  </div>
                  <ExternalLink className="w-3 h-3 text-gray-400 flex-shrink-0 mt-0.5" />
                </div>
                <p className="text-[10px] text-gray-400 mt-1">
                  {article.outlet}
                </p>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
