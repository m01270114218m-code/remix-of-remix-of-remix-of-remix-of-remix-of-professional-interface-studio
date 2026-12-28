-- Restore Roulette 77 to the original image selected in the existing room-games admin settings.
-- Keep the Farm Wheel asset in its separate field.
update public.app_settings
   set value = jsonb_set(value, '{roulette_image_asset_id}', value->'image_asset_id', true)
 where key = 'room_games'
   and jsonb_typeof(value->'image_asset_id') = 'string';
