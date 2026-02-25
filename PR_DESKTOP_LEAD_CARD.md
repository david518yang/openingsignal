# Fix: Add Desktop Lead Card to Restaurant Map

## Problem
The restaurant map's lead card (selected restaurant details) was only showing in the mobile view at the bottom, but was missing in the desktop view. Users could only see selected restaurant details in the modal panel, not as a quick preview card on the map.

## Solution
Added a desktop-specific lead card that appears at the bottom of the map when a restaurant is selected, matching the mobile experience.

## Changes
- Added selected restaurant card to desktop map view
- Positioned at bottom of map with proper z-index
- Includes restaurant name, address, confidence score, type, dates, and action buttons
- Styled with hover effects and proper spacing
- Hidden on mobile (md:hidden class) to avoid duplication

## Testing
1. Go to restaurant map on desktop
2. Click on any restaurant marker
3. Lead card should appear at bottom of map showing restaurant details
4. Card should have "View Details" and "Deep Dive" buttons
5. Click X to close or click elsewhere to deselect

## Screenshots
Mobile view (already working):
- Lead card appears at bottom when restaurant selected

Desktop view (now fixed):
- Lead card now appears at bottom of map when restaurant selected
- Matches mobile styling and functionality