UPDATE tracks t SET artist_name = u.display_name FROM users u WHERE u.webid = t.owner_webid;
