"use client";

import { ExternalLink } from "lucide-react";
import { 
  SiInstagram, 
  SiFacebook, 
  SiYelp,
  SiDoordash,
  SiUbereats,
  SiGrubhub 
} from "react-icons/si";
import { Globe, Newspaper } from "lucide-react";

interface SocialMediaData {
  instagram?: string;
  facebook?: string;
  yelp_url?: string;
  website?: string;
  delivery_apps?: string[];
  news_articles?: Array<{
    title: string;
    url: string;
    snippet?: string;
  }>;
  searched_at?: string;
}

interface WebPresenceSectionProps {
  evidence?: {
    social_media?: SocialMediaData;
  };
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

export function WebPresenceSection({ evidence }: WebPresenceSectionProps) {
  const social = evidence?.social_media;
  
  if (!social) {
    return (
      <div className="text-sm text-gray-400 py-2 px-3">
        No web presence data yet
      </div>
    );
  }

  const hasAnyData = social.instagram || social.facebook || social.yelp_url || 
                     social.website || (social.delivery_apps && social.delivery_apps.length > 0) ||
                     (social.news_articles && social.news_articles.length > 0);

  if (!hasAnyData) {
    return (
      <div className="text-sm text-gray-400 py-2 px-3">
        No social media presence found
      </div>
    );
  }

  return (
    <div className="space-y-3 pl-2">
      {/* Social Media Links */}
      <div className="flex flex-wrap gap-2">
        {social.instagram && (
          <a
            href={`https://instagram.com/${social.instagram.replace('@', '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
          >
            <SiInstagram className="w-3.5 h-3.5" />
            {social.instagram}
          </a>
        )}
        
        {social.facebook && (
          <a
            href={`https://facebook.com/${social.facebook}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
          >
            <SiFacebook className="w-3.5 h-3.5" />
            Facebook
          </a>
        )}
        
        {social.yelp_url && (
          <a
            href={social.yelp_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
          >
            <SiYelp className="w-3.5 h-3.5" />
            Yelp
          </a>
        )}
        
        {social.website && (
          <a
            href={social.website}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-700 text-white rounded-lg text-xs font-medium hover:opacity-90 transition-opacity"
          >
            <Globe className="w-3.5 h-3.5" />
            Website
          </a>
        )}
      </div>

      {/* Delivery Apps */}
      {social.delivery_apps && social.delivery_apps.length > 0 && (
        <div className="pt-1">
          <p className="text-xs text-gray-500 mb-1.5">Available on:</p>
          <div className="flex flex-wrap gap-2">
            {social.delivery_apps.map((platform) => (
              <div
                key={platform}
                className="flex items-center gap-1.5 px-2 py-1 bg-gray-100 rounded-md text-xs text-gray-700"
              >
                <DeliveryIcon platform={platform} />
                <span className="capitalize">{platform}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* News Articles */}
      {social.news_articles && social.news_articles.length > 0 && (
        <div className="pt-1">
          <p className="text-xs text-gray-500 mb-1.5 flex items-center gap-1">
            <Newspaper className="w-3 h-3" />
            Press Coverage
          </p>
          <div className="space-y-1.5">
            {social.news_articles.slice(0, 3).map((article, idx) => (
              <a
                key={idx}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-2 bg-amber-50 border border-amber-100 rounded-lg hover:bg-amber-100 transition-colors"
              >
                <p className="text-xs font-medium text-gray-900 line-clamp-2 flex items-start gap-1">
                  {article.title}
                  <ExternalLink className="w-3 h-3 text-gray-400 shrink-0 mt-0.5" />
                </p>
                {article.snippet && (
                  <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                    {article.snippet}
                  </p>
                )}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Search timestamp */}
      {social.searched_at && (
        <p className="text-[10px] text-gray-400 pt-1">
          Updated {new Date(social.searched_at).toLocaleDateString()}
        </p>
      )}
    </div>
  );
}
