-- Seven sign-in-ready chef accounts (local auth).
-- Shared password: UberChefSeed7!
-- Emails: seed-chef-01@yopmail.com … seed-chef-07@yopmail.com
-- Profile photos: /chefs/seed/imgN.jpg (chef-conn-frontend/public)

DO $$
DECLARE
  pwd_hash TEXT := '$2b$12$Imslro/aJSZHiDSV5a2juuUzh5lBtb.6G8NNdMEdBvcAeAoKhgoKW';
  weekly JSONB := '{
    "monday": {"enabled": true, "startTime": "09:00", "endTime": "20:00"},
    "tuesday": {"enabled": true, "startTime": "09:00", "endTime": "20:00"},
    "wednesday": {"enabled": true, "startTime": "09:00", "endTime": "20:00"},
    "thursday": {"enabled": true, "startTime": "09:00", "endTime": "20:00"},
    "friday": {"enabled": true, "startTime": "09:00", "endTime": "20:00"},
    "saturday": {"enabled": true, "startTime": "10:00", "endTime": "22:00"},
    "sunday": {"enabled": false, "startTime": "10:00", "endTime": "18:00"}
  }'::JSONB;
BEGIN
  IF EXISTS (SELECT 1 FROM users WHERE email = 'seed-chef-01@yopmail.com') THEN
    RETURN;
  END IF;

  INSERT INTO users (
    id, email, first_name, last_name, phone, password_hash, role, email_verified_at
  ) VALUES
    ('22222222-2222-4222-8222-222222222201', 'seed-chef-01@yopmail.com', 'Adaeze', 'Okafor', '+2348011111001', pwd_hash, 'chef', NOW()),
    ('22222222-2222-4222-8222-222222222202', 'seed-chef-02@yopmail.com', 'James', 'Morrison', '+447911111002', pwd_hash, 'chef', NOW()),
    ('22222222-2222-4222-8222-222222222203', 'seed-chef-03@yopmail.com', 'Sofia', 'Rivera', '+12125551003', pwd_hash, 'chef', NOW()),
    ('22222222-2222-4222-8222-222222222204', 'seed-chef-04@yopmail.com', 'Karim', 'Hassan', '+971501111004', pwd_hash, 'chef', NOW()),
    ('22222222-2222-4222-8222-222222222205', 'seed-chef-05@yopmail.com', 'Camille', 'Dubois', '+33611111005', pwd_hash, 'chef', NOW()),
    ('22222222-2222-4222-8222-222222222206', 'seed-chef-06@yopmail.com', 'Priya', 'Sharma', '+14165551006', pwd_hash, 'chef', NOW()),
    ('22222222-2222-4222-8222-222222222207', 'seed-chef-07@yopmail.com', 'Wei', 'Chen', '+6591111007', pwd_hash, 'chef', NOW())
  ON CONFLICT (email) DO NOTHING;

  INSERT INTO chef_profiles (
    user_id, display_name, slug, bio, experience, specialties, services, areas,
    status, price_per_day, rating, review_count, is_available, image_url,
    weekly_schedule, service_schedules
  ) VALUES
    (
      '22222222-2222-4222-8222-222222222201',
      'Chef Adaeze Okafor',
      'chef-adaeze-okafor',
      'Lagos-born chef blending Nigerian heritage with modern plating. Private tasting menus, owambe-scale catering, and weekly meal prep with measurable nutrition goals. Trained in Ikoyi and consulted for boutique hotels across West Africa.',
      '12+',
      ARRAY['Nigerian & Afro-Fusion', 'Contemporary West African'],
      ARRAY['home-dining', 'meal-prep', 'catering'],
      ARRAY['Lagos', 'London', 'Dubai'],
      'approved', 85000, 4.9, 47, true,
      '/chefs/seed/img1.jpg',
      weekly,
      '{"home-dining": {"enabled": true, "startTime": "17:00", "endTime": "22:00"}, "meal-prep": {"enabled": true, "startTime": "09:00", "endTime": "14:00"}, "catering": {"enabled": true, "startTime": "10:00", "endTime": "23:00"}}'::JSONB
    ),
    (
      '22222222-2222-4222-8222-222222222202',
      'Chef James Morrison',
      'chef-james-morrison',
      'Modern British cuisine with seasonal produce and fire-cooked techniques. Executive private dining, countryside retreats, and corporate chef-at-home programs. Former brigade chef in Mayfair with a focus on wine pairing narratives.',
      '8-12',
      ARRAY['Modern British', 'Farm-to-Table'],
      ARRAY['home-dining', 'private-events', 'catering'],
      ARRAY['London', 'Paris', 'Toronto'],
      'approved', 120000, 4.8, 38, true,
      '/chefs/seed/img2.jpg',
      weekly,
      '{"home-dining": {"enabled": true, "startTime": "18:00", "endTime": "23:00"}, "private-events": {"enabled": true, "startTime": "12:00", "endTime": "23:00"}, "catering": {"enabled": true, "startTime": "11:00", "endTime": "22:00"}}'::JSONB
    ),
    (
      '22222222-2222-4222-8222-222222222203',
      'Chef Sofia Rivera',
      'chef-sofia-rivera',
      'Latin American coast-to-coast menu design: ceviche towers, slow-roasted meats, and vibrant vegetarian mains. Ideal for loft dinners in NYC, gallery openings, and family-style celebrations with live fire stations.',
      '8-12',
      ARRAY['Latin American', 'Seafood Specialist'],
      ARRAY['home-dining', 'private-events', 'meal-prep'],
      ARRAY['New York', 'Los Angeles', 'Miami'],
      'approved', 110000, 4.7, 52, true,
      '/chefs/seed/img3.jpg',
      weekly,
      '{"home-dining": {"enabled": true, "startTime": "17:30", "endTime": "22:30"}, "private-events": {"enabled": true, "startTime": "16:00", "endTime": "23:00"}, "meal-prep": {"enabled": true, "startTime": "08:00", "endTime": "13:00"}}'::JSONB
    ),
    (
      '22222222-2222-4222-8222-222222222204',
      'Chef Karim Hassan',
      'chef-karim-hassan',
      'Levantine and Gulf-inspired tasting menus with mezze spreads, charcoal grills, and dessert courses rooted in cardamom and pistachio. Trusted for diplomatic dinners, yacht catering, and Ramadan iftar service.',
      '12+',
      ARRAY['Levantine & Mediterranean', 'Gourmet Pan-African'],
      ARRAY['catering', 'private-events', 'home-dining'],
      ARRAY['Dubai', 'Lagos', 'Singapore'],
      'approved', 135000, 5.0, 29, true,
      '/chefs/seed/img4.jpg',
      weekly,
      '{"catering": {"enabled": true, "startTime": "10:00", "endTime": "23:30"}, "private-events": {"enabled": true, "startTime": "14:00", "endTime": "23:30"}, "home-dining": {"enabled": true, "startTime": "18:00", "endTime": "22:00"}}'::JSONB
    ),
    (
      '22222222-2222-4222-8222-222222222205',
      'Chef Camille Dubois',
      'chef-camille-dubois',
      'Parisian-trained saucier offering bistro classics, patisserie finales, and market-driven carte blanche menus. Specialises in intimate Left Bank-style dinners, vineyard weekends, and pastry-forward afternoon events.',
      '12+',
      ARRAY['French Bistro', 'Pastry & Desserts'],
      ARRAY['home-dining', 'private-events'],
      ARRAY['Paris', 'London', 'New York'],
      'approved', 125000, 4.9, 41, false,
      '/chefs/seed/img5.jpg',
      weekly,
      '{"home-dining": {"enabled": true, "startTime": "18:30", "endTime": "23:00"}, "private-events": {"enabled": true, "startTime": "12:00", "endTime": "22:00"}}'::JSONB
    ),
    (
      '22222222-2222-4222-8222-222222222206',
      'Chef Priya Sharma',
      'chef-priya-sharma',
      'Indian fusion with tandoor techniques, plant-forward thalis, and corporate lunch programs. Menu engineering for dietary needs (vegan, gluten-free, halal-friendly) without sacrificing depth of spice.',
      '8-12',
      ARRAY['Indian Fusion', 'Plant-Forward'],
      ARRAY['meal-prep', 'home-dining', 'catering'],
      ARRAY['Toronto', 'New York', 'London'],
      'approved', 78000, 4.8, 63, true,
      '/chefs/seed/img6.jpg',
      weekly,
      '{"meal-prep": {"enabled": true, "startTime": "07:00", "endTime": "15:00"}, "home-dining": {"enabled": true, "startTime": "17:00", "endTime": "21:30"}, "catering": {"enabled": true, "startTime": "09:00", "endTime": "21:00"}}'::JSONB
    ),
    (
      '22222222-2222-4222-8222-222222222207',
      'Chef Wei Chen',
      'chef-wei-chen',
      'Pan-Asian menus spanning dim sum brunches, omakase-adjacent seafood, and wok-fired sharing plates. Popular for tech executive entertaining in Singapore and skyline apartment chef services.',
      '8-12',
      ARRAY['Pan-Asian', 'Japanese-Inspired'],
      ARRAY['home-dining', 'private-events', 'meal-prep'],
      ARRAY['Singapore', 'Dubai', 'Sydney'],
      'approved', 98000, 4.6, 34, true,
      '/chefs/seed/img7.jpg',
      weekly,
      '{"home-dining": {"enabled": true, "startTime": "18:00", "endTime": "22:30"}, "private-events": {"enabled": true, "startTime": "11:00", "endTime": "22:30"}, "meal-prep": {"enabled": true, "startTime": "08:30", "endTime": "13:30"}}'::JSONB
    )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO subscriptions (
    user_id, email, customer_name, audience, plan_id, billing_interval,
    amount, currency, status, tx_ref, current_period_start, current_period_end, paid_at
  ) VALUES
    ('22222222-2222-4222-8222-222222222201', 'seed-chef-01@yopmail.com', 'Chef Adaeze Okafor', 'chef', 'chef-monthly', 'monthly', 15000, 'NGN', 'active', 'seed-sub-chef-01', NOW(), NOW() + INTERVAL '1 year', NOW()),
    ('22222222-2222-4222-8222-222222222202', 'seed-chef-02@yopmail.com', 'Chef James Morrison', 'chef', 'chef-monthly', 'monthly', 15000, 'NGN', 'active', 'seed-sub-chef-02', NOW(), NOW() + INTERVAL '1 year', NOW()),
    ('22222222-2222-4222-8222-222222222203', 'seed-chef-03@yopmail.com', 'Chef Sofia Rivera', 'chef', 'chef-monthly', 'monthly', 15000, 'NGN', 'active', 'seed-sub-chef-03', NOW(), NOW() + INTERVAL '1 year', NOW()),
    ('22222222-2222-4222-8222-222222222204', 'seed-chef-04@yopmail.com', 'Chef Karim Hassan', 'chef', 'chef-monthly', 'monthly', 15000, 'NGN', 'active', 'seed-sub-chef-04', NOW(), NOW() + INTERVAL '1 year', NOW()),
    ('22222222-2222-4222-8222-222222222205', 'seed-chef-05@yopmail.com', 'Chef Camille Dubois', 'chef', 'chef-monthly', 'monthly', 15000, 'NGN', 'active', 'seed-sub-chef-05', NOW(), NOW() + INTERVAL '1 year', NOW()),
    ('22222222-2222-4222-8222-222222222206', 'seed-chef-06@yopmail.com', 'Chef Priya Sharma', 'chef', 'chef-monthly', 'monthly', 15000, 'NGN', 'active', 'seed-sub-chef-06', NOW(), NOW() + INTERVAL '1 year', NOW()),
    ('22222222-2222-4222-8222-222222222207', 'seed-chef-07@yopmail.com', 'Chef Wei Chen', 'chef', 'chef-monthly', 'monthly', 15000, 'NGN', 'active', 'seed-sub-chef-07', NOW(), NOW() + INTERVAL '1 year', NOW())
  ON CONFLICT (tx_ref) DO NOTHING;

  INSERT INTO chef_reviews (chef_profile_id, reviewer_name, rating, comment)
  SELECT p.id, r.reviewer_name, r.rating, r.comment
  FROM (VALUES
    ('chef-adaeze-okafor', 'Amara D.', 5, 'The jollof arancini course alone was worth it. Seamless service for 14 guests.'),
    ('chef-adaeze-okafor', 'Tom H.', 5, 'Meal prep bowls kept our team energized all week. Portion math was spot on.'),
    ('chef-james-morrison', 'Eleanor P.', 5, 'Fire-roasted lamb with foraged herbs — tasted like the Cotswolds in our dining room.'),
    ('chef-james-morrison', 'Marcus L.', 4, 'Beautiful plating and thoughtful non-alcoholic pairings.'),
    ('chef-sofia-rivera', 'Diana K.', 5, 'Gallery dinner for 30 — vibrant, fast, and zero compromise on flavor.'),
    ('chef-sofia-rivera', 'Rafael M.', 4, 'Ceviche station was the highlight. Would book again for a summer rooftop.'),
    ('chef-karim-hassan', 'Layla F.', 5, 'Iftar for extended family: generous mezze, perfect timing, respectful service.'),
    ('chef-karim-hassan', 'Omar S.', 5, 'Diplomatic dinner executed flawlessly. Menu notes were appreciated.'),
    ('chef-camille-dubois', 'Juliette A.', 5, 'Duck confit and tarte tatin — textbook technique with personal flair.'),
    ('chef-camille-dubois', 'Henry W.', 4, 'Pastry finale stole the show. Booking again for anniversary.'),
    ('chef-priya-sharma', 'Neha R.', 5, 'Vegan thali that satisfied our whole mixed-diet family.'),
    ('chef-priya-sharma', 'Chris B.', 5, 'Corporate lunch program reduced our ordering chaos to one WhatsApp thread.'),
    ('chef-wei-chen', 'Kevin T.', 5, 'Dim sum brunch at home felt like a five-star hotel popup.'),
    ('chef-wei-chen', 'Michelle Y.', 4, 'Seafood course was exceptional. Clear communication on sourcing.')
  ) AS r(slug, reviewer_name, rating, comment)
  JOIN chef_profiles p ON p.slug = r.slug;
END $$;