/**
 * Territory Jobs Database Schema and API
 * Stores job results and restaurant data with contact information
 */

export interface StoredTerritory {
  id: string;
  job_id: string;
  zip_codes: string[];
  filters: {
    min_confidence_score?: number;
    opened_after?: string;
  };
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  total_restaurants: number;
  successful_contacts: number;
  created_at: string;
  completed_at: string | null;
  user_id?: string;
}

export interface StoredRestaurant {
  id: string;
  territory_id: string;
  restaurant_id: string;
  restaurant_name: string;
  address: string;
  zip_code: string;
  lat: number;
  lon: number;
  confidence_score: number;
  has_contact: boolean; // true if has owner/agent contact
  success: boolean; // true if successfully matched with CA SOS data
}

export interface StoredContact {
  id: string;
  restaurant_id: string; // FK to StoredRestaurant
  entity_name: string | null;
  entity_number: string | null;
  agent_name: string | null;
  agent_address: string | null;
  agent_phone: string | null; // Key field for determining green/red
  status: string | null;
  processed_at: string;
  error_message: string | null;
}

export interface StoredJobResult {
  territory: StoredTerritory;
  restaurants: StoredRestaurant[];
  contacts: Map<string, StoredContact>; // restaurant_id -> contact
}

// Alias for use in map components
export type RestaurantMarker = StoredRestaurant & { contact?: StoredContact };

/**
 * IndexedDB Implementation for Local Storage
 * Allows offline access and quick retrieval of stored jobs
 */
export class TerritoryJobsDB {
  private dbName = 'restaurant_finder_db';
  private version = 1;
  private db: IDBDatabase | null = null;

  private stores = {
    territories: 'territories',
    restaurants: 'restaurants',
    contacts: 'contacts',
  };

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => {
        reject(new Error(`Failed to open IndexedDB: ${request.error}`));
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create territories store
        if (!db.objectStoreNames.contains(this.stores.territories)) {
          const territoryStore = db.createObjectStore(this.stores.territories, {
            keyPath: 'id',
          });
          territoryStore.createIndex('job_id', 'job_id', { unique: true });
          territoryStore.createIndex('created_at', 'created_at');
        }

        // Create restaurants store
        if (!db.objectStoreNames.contains(this.stores.restaurants)) {
          const restaurantStore = db.createObjectStore(this.stores.restaurants, {
            keyPath: 'id',
          });
          restaurantStore.createIndex('territory_id', 'territory_id');
          restaurantStore.createIndex('has_contact', 'has_contact');
        }

        // Create contacts store
        if (!db.objectStoreNames.contains(this.stores.contacts)) {
          const contactStore = db.createObjectStore(this.stores.contacts, {
            keyPath: 'id',
          });
          contactStore.createIndex('restaurant_id', 'restaurant_id');
        }
      };
    });
  }

  /**
   * Save territory job results to database
   */
  async saveJobResults(result: StoredJobResult): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [this.stores.territories, this.stores.restaurants, this.stores.contacts],
        'readwrite'
      );

      transaction.onerror = () => {
        reject(new Error('Transaction failed'));
      };

      transaction.oncomplete = () => {
        resolve();
      };

      // Save territory
      transaction
        .objectStore(this.stores.territories)
        .put(result.territory);

      // Save restaurants
      result.restaurants.forEach((restaurant) => {
        transaction.objectStore(this.stores.restaurants).put(restaurant);
      });

      // Save contacts
      result.contacts.forEach((contact) => {
        transaction.objectStore(this.stores.contacts).put(contact);
      });
    });
  }

  /**
   * Retrieve a complete job result by territory ID
   */
  async getJobResults(territoryId: string): Promise<StoredJobResult | null> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [this.stores.territories, this.stores.restaurants, this.stores.contacts],
        'readonly'
      );

      let territory: StoredTerritory | null = null;
      let restaurants: StoredRestaurant[] = [];
      let contacts = new Map<string, StoredContact>();
      let completed = 0;

      // Get territory
      const territoryRequest = transaction
        .objectStore(this.stores.territories)
        .get(territoryId);

      territoryRequest.onsuccess = () => {
        territory = territoryRequest.result || null;
        completed++;
        checkComplete();
      };

      // Get restaurants
      const restaurantIndex = transaction
        .objectStore(this.stores.restaurants)
        .index('territory_id');

      const restaurantRequest = restaurantIndex.getAll(territoryId);

      restaurantRequest.onsuccess = () => {
        restaurants = restaurantRequest.result;
        completed++;
        checkComplete();
      };

      // Get all contacts
      const contactRequest = transaction
        .objectStore(this.stores.contacts)
        .getAll();

      contactRequest.onsuccess = () => {
        const allContacts = contactRequest.result;
        // Filter contacts for this territory's restaurants
        const restaurantIds = new Set(restaurants.map((r) => r.id));
        allContacts.forEach((contact) => {
          if (restaurantIds.has(contact.restaurant_id)) {
            contacts.set(contact.restaurant_id, contact);
          }
        });
        completed++;
        checkComplete();
      };

      const checkComplete = () => {
        if (completed === 3) {
          if (territory) {
            resolve({ territory, restaurants, contacts });
          } else {
            resolve(null);
          }
        }
      };

      transaction.onerror = () => {
        reject(new Error('Failed to retrieve job results'));
      };
    });
  }

  /**
   * Get all saved territories
   */
  async getAllTerritories(): Promise<StoredTerritory[]> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.stores.territories], 'readonly');
      const request = transaction.objectStore(this.stores.territories).getAll();

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(new Error('Failed to retrieve territories'));
      };
    });
  }

  /**
   * Get territory by job ID
   */
  async getTerritoryByJobId(jobId: string): Promise<StoredTerritory | null> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.stores.territories], 'readonly');
      const index = transaction.objectStore(this.stores.territories).index('job_id');
      const request = index.get(jobId);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        reject(new Error('Failed to retrieve territory'));
      };
    });
  }

  /**
   * Get restaurants for a territory with contact status
   */
  async getRestaurantsByTerritory(
    territoryId: string
  ): Promise<Array<StoredRestaurant & { contact?: StoredContact }>> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [this.stores.restaurants, this.stores.contacts],
        'readonly'
      );

      const restaurantIndex = transaction
        .objectStore(this.stores.restaurants)
        .index('territory_id');

      const restaurantRequest = restaurantIndex.getAll(territoryId);

      restaurantRequest.onsuccess = () => {
        const restaurants = restaurantRequest.result;
        const contactStore = transaction.objectStore(this.stores.contacts);

        let contactsLoaded = 0;
        const restaurantsWithContacts = restaurants.map((r) => ({ ...r }));

        restaurants.forEach((restaurant, index) => {
          const contactRequest = contactStore.get(restaurant.id);

          contactRequest.onsuccess = () => {
            if (contactRequest.result) {
              restaurantsWithContacts[index].contact = contactRequest.result;
            }
            contactsLoaded++;

            if (contactsLoaded === restaurants.length) {
              resolve(restaurantsWithContacts);
            }
          };
        });

        if (restaurants.length === 0) {
          resolve([]);
        }
      };

      restaurantRequest.onerror = () => {
        reject(new Error('Failed to retrieve restaurants'));
      };
    });
  }

  /**
   * Estimate restaurant count by ZIP codes from existing data
   * This queries the main restaurant database, not territory results
   */
  async estimateCountByZips(zipCodes: string[], minConfidence?: number): Promise<number> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.stores.restaurants], 'readonly');
      const request = transaction.objectStore(this.stores.restaurants).getAll();

      request.onsuccess = () => {
        const restaurants = request.result;
        let count = 0;

        restaurants.forEach((restaurant) => {
          // Check if restaurant ZIP code matches
          const zipMatch = zipCodes.some(
            (zip) => restaurant.zip_code && restaurant.zip_code.trim() === zip.trim()
          );

          // Check confidence score if provided
          const confidenceMatch = !minConfidence || restaurant.confidence_score >= minConfidence;

          if (zipMatch && confidenceMatch) {
            count++;
          }
        });

        resolve(count);
      };

      request.onerror = () => {
        console.warn('Failed to query restaurants, returning 0');
        resolve(0); // Return 0 if query fails instead of rejecting
      };
    });
  }

  /**
   * Get restaurants for specific ZIP codes
   */
  async getRestaurantsByZips(zipCodes: string[], minConfidence?: number): Promise<StoredRestaurant[]> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.stores.restaurants], 'readonly');
      const request = transaction.objectStore(this.stores.restaurants).getAll();

      request.onsuccess = () => {
        const restaurants = request.result;
        const filtered: StoredRestaurant[] = [];

        restaurants.forEach((restaurant) => {
          // Check if restaurant ZIP code matches
          const zipMatch = zipCodes.some(
            (zip) => restaurant.zip_code && restaurant.zip_code.trim() === zip.trim()
          );

          // Check confidence score if provided
          const confidenceMatch = !minConfidence || restaurant.confidence_score >= minConfidence;

          if (zipMatch && confidenceMatch) {
            filtered.push(restaurant);
          }
        });

        resolve(filtered);
      };

      request.onerror = () => {
        console.error('Failed to retrieve restaurants');
        resolve([]); // Return empty array if query fails
      };
    });
  }

  /**
   * Clear all data (for testing)
   */
  async clear(): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [this.stores.territories, this.stores.restaurants, this.stores.contacts],
        'readwrite'
      );

      transaction.objectStore(this.stores.territories).clear();
      transaction.objectStore(this.stores.restaurants).clear();
      transaction.objectStore(this.stores.contacts).clear();

      transaction.oncomplete = () => {
        resolve();
      };

      transaction.onerror = () => {
        reject(new Error('Failed to clear database'));
      };
    });
  }
}

// Export singleton instance
export const territoryJobsDB = new TerritoryJobsDB();
