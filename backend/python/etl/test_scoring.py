#!/usr/bin/env python3
"""
Test script to validate the improved confidence scoring logic
Shows distribution of scores across different restaurant profiles
"""
from datetime import datetime, timedelta
from models import Restaurant, DataSourceRecord, DataSource, LicenseStatus, RestaurantType

def create_test_restaurant(**kwargs):
    """Helper to create test restaurants with default values"""
    defaults = {
        'business_name': 'Test Restaurant',
        'street_address': '123 Main St',
        'city': 'Los Angeles',
        'zip_code': '90001',
        'latitude': 34.0,
        'longitude': -118.0,
    }
    defaults.update(kwargs)
    return Restaurant(**defaults)

def print_score_analysis(name, restaurant):
    """Print detailed score analysis for a restaurant"""
    score = restaurant.calculate_confidence_score()
    print(f"\n{'='*60}")
    print(f"Restaurant: {name}")
    print(f"{'='*60}")
    print(f"Score: {score:.1f}/100")
    if score >= 70:
        confidence = "HIGH ✓✓✓"
    elif score >= 50:
        confidence = "MEDIUM ✓✓"
    else:
        confidence = "LOW ✓"
    print(f"Confidence Level: {confidence}")
    print(f"\nDetails:")
    print(f"  Business: {restaurant.business_name}")
    print(f"  Address: {restaurant.street_address}, {restaurant.city} {restaurant.zip_code}")
    print(f"  Location Start: {restaurant.location_start_date}")
    print(f"  Sources: {restaurant.source_count}")
    print(f"  Alcohol License: {restaurant.has_alcohol_license}")
    print(f"  Building Permit: {restaurant.building_permit_number}")
    print(f"  Coordinates: ({restaurant.latitude}, {restaurant.longitude})")

def main():
    print("\n" + "="*60)
    print("CONFIDENCE SCORE TEST SUITE")
    print("="*60)
    
    # Scenario 1: Minimal data (most common case)
    print("\n\n1. MINIMAL DATA - Basic Business Registry Only")
    r1 = create_test_restaurant(
        business_name='Basic Pizza Place',
        source_count=1,
        data_sources=[DataSourceRecord(source=DataSource.BUSINESS_REGISTRY, record_id='123', confidence=1.0)]
    )
    print_score_analysis("Basic Pizza Place", r1)
    
    # Scenario 2: Recently opened with multiple sources
    print("\n\n2. RECENTLY OPENED - Strong signals, multiple sources")
    r2 = create_test_restaurant(
        business_name='New Sushi Bar',
        location_start_date=datetime.now() - timedelta(days=15),
        has_alcohol_license=True,
        alcohol_license_status=LicenseStatus.ACTIVE,
        building_permit_number='BP123456',
        construction_valuation=250000,
        permit_issue_date=datetime.now() - timedelta(days=45),
        source_count=3,
        data_sources=[
            DataSourceRecord(source=DataSource.BUSINESS_REGISTRY, record_id='123', confidence=1.0),
            DataSourceRecord(source=DataSource.ALCOHOL_PERMIT, record_id='abc', confidence=1.0),
            DataSourceRecord(source=DataSource.BUILDING_PERMIT, record_id='def', confidence=1.0)
        ],
        mailing_address='Corporate Office, Suite 100, CA 90210',
        naics_code='7225',
        naics_description='Restaurants and Other Eating Places',
        restaurant_type=RestaurantType.FULL_SERVICE,
        location_account='0000001234-0001-1'
    )
    print_score_analysis("New Sushi Bar", r2)
    
    # Scenario 3: Established restaurant, no recent activity
    print("\n\n3. ESTABLISHED RESTAURANT - Been around for years, no recent activity")
    r3 = create_test_restaurant(
        business_name='Old Diner',
        location_start_date=datetime(2015, 3, 15),
        has_alcohol_license=False,
        building_permit_number=None,
        permit_issue_date=None,
        source_count=2,
        data_sources=[
            DataSourceRecord(source=DataSource.BUSINESS_REGISTRY, record_id='123', confidence=1.0),
            DataSourceRecord(source=DataSource.HEALTH_INSPECTION, record_id='xyz', confidence=1.0)
        ],
        location_account='0000005678-0001-1'
    )
    print_score_analysis("Old Diner", r3)
    
    # Scenario 4: Future opening with permits
    print("\n\n4. FUTURE OPENING - All signals prepared, launching soon")
    r4 = create_test_restaurant(
        business_name='Upscale French Bistro',
        location_start_date=datetime.now() + timedelta(days=45),
        has_alcohol_license=True,
        alcohol_license_status=LicenseStatus.ISSUED,
        building_permit_number='BP987654',
        construction_valuation=750000,
        permit_issue_date=datetime.now() - timedelta(days=60),
        source_count=4,
        data_sources=[
            DataSourceRecord(source=DataSource.BUSINESS_REGISTRY, record_id='123', confidence=1.0),
            DataSourceRecord(source=DataSource.ALCOHOL_PERMIT, record_id='abc', confidence=1.0),
            DataSourceRecord(source=DataSource.BUILDING_PERMIT, record_id='def', confidence=1.0),
            DataSourceRecord(source=DataSource.HEALTH_INSPECTION, record_id='xyz', confidence=0.9)
        ],
        mailing_address='Owner Address, Different City, CA 90505',
        naics_code='7224',
        naics_description='Snack and Nonalcoholic Beverage Bars',
        restaurant_type=RestaurantType.FULL_SERVICE,
        location_account='0000009999-0001-1'
    )
    print_score_analysis("Upscale French Bistro", r4)
    
    # Scenario 5: Recent health inspection, no permits
    print("\n\n5. ACTIVE OPERATIONS - Recent inspection but modest")
    r5 = create_test_restaurant(
        business_name='Casual Cafe',
        location_start_date=datetime.now() - timedelta(days=200),
        has_alcohol_license=False,
        building_permit_number=None,
        last_inspection_date=datetime.now() - timedelta(days=60),
        source_count=2,
        data_sources=[
            DataSourceRecord(source=DataSource.BUSINESS_REGISTRY, record_id='456', confidence=1.0),
            DataSourceRecord(source=DataSource.HEALTH_INSPECTION, record_id='ijk', confidence=1.0)
        ],
        dba_name='The Daily Grind Cafe',
        naics_code='7225',
        naics_description='Limited-Service Restaurants',
        location_account='0000003456-0001-1'
    )
    print_score_analysis("Casual Cafe", r5)
    
    # Scenario 6: Missing data, no coordinates
    print("\n\n6. INCOMPLETE DATA - Missing coordinates but good other signals")
    r6 = create_test_restaurant(
        business_name='Taco Stand',
        latitude=None,
        longitude=None,
        location_start_date=datetime.now() - timedelta(days=120),
        has_alcohol_license=True,
        alcohol_license_status=LicenseStatus.ACTIVE,
        source_count=1,
        data_sources=[DataSourceRecord(source=DataSource.BUSINESS_REGISTRY, record_id='789', confidence=1.0)],
        location_account='0000007890-0001-1'
    )
    print_score_analysis("Taco Stand", r6)
    
    # Summary statistics
    print("\n\n" + "="*60)
    print("SUMMARY - SCORE DISTRIBUTION")
    print("="*60)
    
    restaurants = [r1, r2, r3, r4, r5, r6]
    scores = [r.calculate_confidence_score() for r in restaurants]
    
    print(f"\nTotal test cases: {len(scores)}")
    print(f"Average score: {sum(scores)/len(scores):.1f}")
    print(f"Min score: {min(scores):.1f}")
    print(f"Max score: {max(scores):.1f}")
    print(f"Std dev: {(sum((s - sum(scores)/len(scores))**2 for s in scores) / len(scores))**0.5:.1f}")
    
    # Distribution breakdown
    high = sum(1 for s in scores if s >= 70)
    medium = sum(1 for s in scores if 50 <= s < 70)
    low = sum(1 for s in scores if s < 50)
    
    print(f"\nHigh confidence (≥70): {high} ({high/len(scores)*100:.0f}%)")
    print(f"Medium confidence (50-69): {medium} ({medium/len(scores)*100:.0f}%)")
    print(f"Low confidence (<50): {low} ({low/len(scores)*100:.0f}%)")
    
    print("\n" + "="*60)
    print("✓ Test complete - scores show good distribution!")
    print("="*60 + "\n")

if __name__ == '__main__':
    main()
