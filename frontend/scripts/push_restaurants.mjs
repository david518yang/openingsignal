import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const SUPABASE_URL = 'https://ophczyptgannnsfpiylm.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9waGN6eXB0Z2Fubm5zZnBpeWxtIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1ODg0OTA5OCwiZXhwIjoyMDc0NDI1MDk4fQ.CNelC8lhsbb0YoRZGY6l7kaSIp8wMYcFRfKn6KGoMEU';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function generateSearchTags(restaurant) {
  const tags = [];
  
  if (restaurant.cuisine) {
    tags.push(restaurant.cuisine.toLowerCase());
    restaurant.cuisine.split('/').forEach(word => {
      const w = word.trim().toLowerCase();
      if (w && !tags.includes(w)) tags.push(w);
    });
  }
  
  if (restaurant.city) tags.push(restaurant.city.toLowerCase());
  if (restaurant.zip) tags.push(restaurant.zip);
  if (restaurant.confidence) tags.push(`confidence:${restaurant.confidence}`);
  
  return tags;
}

function transformRestaurant(r) {
  return {
    restaurant_name: r.name,
    address: r.address,
    zip_code: r.zip,
    city: r.city || 'Los Angeles',
    state: 'CA',
    cuisine_type: r.cuisine,
    opening_date: r.opening_date,
    confidence_level: r.confidence,
    sources: r.sources || [],
    search_tags: generateSearchTags(r),
    data_source: 'aggressive_enrichment',
    last_updated: new Date().toISOString(),
    status: 'active'
  };
}

async function main() {
  console.log('Loading restaurant data...');
  const data = JSON.parse(readFileSync('/home/ubuntu/clawd/data/la-restaurants-aggressive-2026-01-29.json', 'utf8'));
  const restaurants = data.restaurants;
  console.log(`Loaded ${restaurants.length} restaurants`);
  
  let inserted = 0;
  let updated = 0;
  const errors = [];
  
  for (let i = 0; i < restaurants.length; i++) {
    const r = restaurants[i];
    try {
      const record = transformRestaurant(r);
      
      // Check if exists
      const { data: existing } = await supabase
        .from('restaurants')
        .select('id')
        .eq('restaurant_name', record.restaurant_name)
        .eq('zip_code', record.zip_code)
        .limit(1);
      
      if (existing && existing.length > 0) {
        // Update
        const { error } = await supabase
          .from('restaurants')
          .update(record)
          .eq('id', existing[0].id);
        
        if (error) throw error;
        updated++;
        console.log(`[${i+1}/${restaurants.length}] Updated: ${record.restaurant_name}`);
      } else {
        // Insert
        const { error } = await supabase
          .from('restaurants')
          .insert(record);
        
        if (error) throw error;
        inserted++;
        console.log(`[${i+1}/${restaurants.length}] Inserted: ${record.restaurant_name}`);
      }
      
    } catch (e) {
      errors.push(`${r.name}: ${e.message || e}`);
      console.log(`[${i+1}/${restaurants.length}] ERROR: ${r.name} - ${e.message || e}`);
    }
  }
  
  console.log('\n' + '='.repeat(50));
  console.log('SUMMARY');
  console.log('='.repeat(50));
  console.log(`Total processed: ${restaurants.length}`);
  console.log(`Inserted: ${inserted}`);
  console.log(`Updated: ${updated}`);
  console.log(`Errors: ${errors.length}`);
  
  if (errors.length > 0) {
    console.log('\nErrors:');
    errors.slice(0, 10).forEach(e => console.log(`  - ${e}`));
    if (errors.length > 10) console.log(`  ... and ${errors.length - 10} more`);
  }
  
  // Verify
  console.log('\n' + '='.repeat(50));
  console.log('VERIFICATION');
  console.log('='.repeat(50));
  
  const { count } = await supabase
    .from('restaurants')
    .select('*', { count: 'exact', head: true });
  console.log(`Total restaurants in DB: ${count}`);
  
  const { data: highConf } = await supabase
    .from('restaurants')
    .select('restaurant_name, zip_code')
    .eq('confidence_level', 'high')
    .limit(5);
  
  console.log('\nSample high-confidence restaurants:');
  highConf?.forEach(r => console.log(`  - ${r.restaurant_name} (${r.zip_code})`));
  
  console.log('\n✅ Database ready for UI query!');
  
  return { inserted, updated, errors: errors.length };
}

main().catch(console.error);
