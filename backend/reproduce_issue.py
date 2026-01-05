
import os
import sys
import spotipy
from spotipy.oauth2 import SpotifyOAuth
from sqlalchemy.orm import Session
from database import SessionLocal
from models import SpotifyConfig, User

# Ensure we can import from backend
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def reproduce():
    db = SessionLocal()
    try:
        # Get first user with spotify config
        config = db.query(SpotifyConfig).first()
        if not config:
            print("No Spotify configuration found in database.")
            return

        print(f"Using configuration for user ID: {config.user_id}")
        
        sp = spotipy.Spotify(auth_manager=SpotifyOAuth(
            client_id=config.client_id,
            client_secret=config.client_secret,
            redirect_uri=config.redirect_uri,
            scope="user-library-read playlist-read-private",
            cache_path=f".spotify_cache_{config.user_id}"
        ))

        playlist_id = "37i9dQZF1DX0hAXqBDwvwI"
        print(f"Attempting to fetch playlist: {playlist_id}")

        print(f"Attempting to fetch playlist: {playlist_id}")

        # Try 1: Standard call (failed before)
        # try:
        #     playlist = sp.playlist(playlist_id)
        #     print(f"Success! Found playlist: {playlist['name']}")
        # except Exception as e:
        #     print(f"Standard call failed: {e}")

        # Try 2: Market = US
        try:
            print("Trying with market='US'...")
            playlist = sp.playlist(playlist_id, market="US")
            print(f"Success with market='US'! Found playlist: {playlist['name']}")
        except Exception as e:
            print(f"Market='US' failed: {e}")

        # Try 3: Market = from_token
        try:
            print("Trying with market='from_token'...")
            playlist = sp.playlist(playlist_id, market="from_token")
            print(f"Success with market='from_token'! Found playlist: {playlist['name']}")
        except Exception as e:
            print(f"Market='from_token' failed: {e}")

        # Try 4: Empty additional_types list
        try:
            print("Trying with additional_types=[]...")
            playlist = sp.playlist(playlist_id, additional_types=[])
            print(f"Success with additional_types=[]! Found playlist: {playlist['name']}")
        except Exception as e:
            print(f"additional_types=[] failed: {e}")

        # Try 5: Control Playlist (Today's Top Hits)
        control_id = "37i9dQZF1DXcBWIGoYBM5M"
        print(f"\nAttempting to fetch CONTROL playlist: {control_id}")
        try:
            playlist = sp.playlist(control_id)
            print(f"Success! Found CONTROL playlist: {playlist['name']}")
        except Exception as e:
            print(f"CONTROL playlist failed: {e}")
            if hasattr(e, 'http_status'):
                print(f"HTTP Status: {e.http_status}")

        # Try 6: Search
        print("\nAttempting to SEARCH for 'Shape of You'")
        try:
            results = sp.search(q='Shape of You', limit=1, type='track')
            if results['tracks']['items']:
                print(f"Success! Found track: {results['tracks']['items'][0]['name']}")
            else:
                print("Search returned no results but no error.")
        except Exception as e:
            print(f"Search failed: {e}")
            if hasattr(e, 'http_status'):
                print(f"HTTP Status: {e.http_status}")

        # Try 7: Direct GET without additional_types
        print("\nAttempting to Direct GET playlist (no params)")
        try:
            # Bypass spotipy.playlist wrapper
            playlist = sp._get(f'playlists/{playlist_id}')
            print(f"Success with Direct GET! Found playlist: {playlist['name']}")
        except Exception as e:
            print(f"Direct GET failed: {e}")
            if hasattr(e, 'http_status'):
                print(f"HTTP Status: {e.http_status}")

        # Try 8: Check User Profile (Debug Token)
        print("\nAttempting to get Current User Profile")
        try:
            me = sp.me()
            print(f"Success! Logged in as: {me['display_name']} ({me['id']})")
            print(f"Country: {me.get('country', 'Unknown')}")
            print(f"Product: {me.get('product', 'Unknown')}")
        except Exception as e:
            print(f"User Profile check failed: {e}")

    finally:
        db.close()

if __name__ == "__main__":
    reproduce()
