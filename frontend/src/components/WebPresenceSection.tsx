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
  url: string;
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
    url: string;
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

const SOCIAL_COLORS = {
  instagram: "bg-gradient-to-r from-purple-500 to-pink-500 text-white",
  facebook: "bg-blue-600 text-white",
  yelp: "bg-red-600 text-white",
  tiktok: "bg-black text-white",
  twitter: "bg-blue-400 text-white",
};

export function WebPresenceSection({ evidence }: WebPresenceSectionProps) {
  const social = evidence?.social_media;
  const website = evidence?.official_website;
  const news = evidence?.news_articles || [];
  const delivery = evidence?.delivery_apps || [];
  
  const hasAnyData = 
    (social && Object.values(social).some(v => v)) ||
    website ||
    news.length > 0 ||
    delivery.length > 0;

  if (!hasAnyData) {
    return (
      <div className="text-sm text-gray-400 py-2 px-3">
        No web presence found (only high-confidence results shown)
      </div>
    );
  }

  return (
    <div className="space-y-3 pl-2">
      {/* Social Media Links */}
      {social && (
        <div className="flex flex-wrap gap-2">
          {social.instagram && (
            <a
              href={social.instagram.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="instagram" />
              {social.instagram.handle || "Instagram"}
            </a>
          )}
          
          {social.facebook && (
            <a
              href={social.facebook.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="facebook" />
              {social.facebook.handle || "Facebook"}
            </a>
          )}

          {social.yelp && (
            <a
              href={social.yelp.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="yelp" />
              Yelp
            </a>
          )}

          {social.tiktok && (
            <a
              href={social.tiktok.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-black text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
            >
              <SocialIcon platform="tiktok" />
              {social.tiktok.handle || "TikTok"}
            </a>
          )}

          {social.twitter && (
            <a
              href={social.twitter.url}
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

      {/* Official Website */}
      {website && (
        <div className="pt-1">
          <a
            href={website.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-700 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity w-fit"
          >
            <Globe className="w-4 h-4" />
            {(() => {
              try {
                const url = new URL(website.url);
                return url.hostname.replace(/^www\./, '');
              } catch {
                return 'Website';
              }
            })()}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* Delivery Apps */}
      {delivery.length > 0 && (
        <div className="pt-1">
          <p className="text-xs text-gray-500 mb-1.5">Available on:</p>
          <div className="flex flex-wrap gap-2">
            {delivery.map((app, idx) => (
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
