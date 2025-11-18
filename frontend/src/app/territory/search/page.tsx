import TerritoryJobCreator from "@/components/TerritoryJobCreator";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function TerritorySearchPage() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 md:p-6 overflow-hidden relative">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl opacity-40 animate-pulse-subtle" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-secondary/10 rounded-full blur-3xl opacity-40 animate-pulse-subtle" style={{ animationDelay: '1s' }} />
      </div>

      <div className="w-full max-w-4xl relative z-10">
        {/* Modern Header */}
        <div className="text-center mb-10 md:mb-12 animate-slideInDown">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/20 rounded-full mb-4">
            <span className="text-xs font-mono text-primary font-semibold">TERRITORY MODE</span>
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse"></span>
          </div>
          <h1 className="text-4xl md:text-5xl font-syne font-bold text-foreground mb-3">
            Territory Enrichment
          </h1>
          <p className="text-muted-foreground text-sm md:text-base max-w-lg mx-auto">
            Batch enrich restaurants with CA Secretary of State contact information and people data
          </p>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
          {/* Form Section - Left Side / Top on Mobile */}
          <div className="lg:col-span-2 animate-slideInUp">
            <TerritoryJobCreator />
          </div>

          {/* Modern Info Sidebar - Right Side / Bottom on Mobile */}
          <div className="animate-slideInUp" style={{ animationDelay: '100ms' }}>
            <div className="glass rounded-lg p-6 h-fit border border-primary/20">
              <h3 className="font-syne text-lg font-bold text-foreground mb-5 flex items-center gap-2">
                <span className="w-1 h-6 bg-gradient-to-b from-primary to-secondary rounded-full"></span>
                How It Works
              </h3>

              <div className="space-y-4">
                <div className="flex gap-3 group">
                  <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/30 transition-colors">
                    <span className="text-sm">📍</span>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground text-sm">Map Visualization</p>
                    <p className="text-muted-foreground text-xs mt-0.5">
                      See all restaurants mapped in real-time
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 group">
                  <div className="w-8 h-8 rounded-lg bg-success/20 flex items-center justify-center flex-shrink-0 group-hover:bg-success/30 transition-colors">
                    <span className="text-sm">✓</span>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground text-sm">Contact Verification</p>
                    <p className="text-muted-foreground text-xs mt-0.5">
                      Green = contact data found and verified
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 group">
                  <div className="w-8 h-8 rounded-lg bg-secondary/20 flex items-center justify-center flex-shrink-0 group-hover:bg-secondary/30 transition-colors">
                    <span className="text-sm">⚡</span>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground text-sm">Live Progress</p>
                    <p className="text-muted-foreground text-xs mt-0.5">
                      Real-time updates as data is processed
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 group">
                  <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center flex-shrink-0 group-hover:bg-muted transition-colors">
                    <span className="text-sm">💾</span>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground text-sm">Persistent Storage</p>
                    <p className="text-muted-foreground text-xs mt-0.5">
                      Results saved for future reference
                    </p>
                  </div>
                </div>
              </div>

              {/* Divider with accent */}
              <div className="my-6 relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>
                </div>
              </div>

              {/* Quick Links - Redesigned */}
              <div>
                <Link
                  href="/"
                  className="group flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 hover:border-primary/40 hover:bg-primary/15 transition-all text-xs font-semibold text-primary mb-3"
                >
                  <span>←</span>
                  <span>Restaurant Search</span>
                  <ArrowRight className="w-3 h-3 ml-auto group-hover:translate-x-0.5 transition-transform" />
                </Link>
                <p className="text-xs text-muted-foreground">
                  Switch to individual restaurant lookup mode
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
