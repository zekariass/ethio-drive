-- V24__refactor_options_single_asset.sql
-- Refactor options table to use single asset instead of multiple assets
-- Change from: assets: {assets: [{url, type, ...}, ...]} (array of assets)
-- Change to: assets: {url, type, alt, caption, order, size} (single asset object)

-- Migrate existing data: extract first asset from array and replace with single object
UPDATE options
SET assets = jsonb_build_object(
    'url', assets->'assets'->0->>'url',
    'type', assets->'assets'->0->>'type',
    'alt', assets->'assets'->0->>'alt',
    'caption', assets->'assets'->0->>'caption',
    'order', COALESCE((assets->'assets'->0->>'order')::int, 0),
    'size', COALESCE((assets->'assets'->0->>'size')::bigint, 0)
)
WHERE assets IS NOT NULL 
  AND jsonb_typeof(assets->'assets') = 'array'
  AND jsonb_array_length(assets->'assets') > 0;

-- Set to null if assets was empty array or had no valid data
UPDATE options
SET assets = NULL
WHERE assets IS NOT NULL 
  AND (
    jsonb_typeof(assets->'assets') != 'array' 
    OR jsonb_array_length(assets->'assets') = 0
  );

-- Update comment to reflect new structure
COMMENT ON COLUMN options.assets IS 'Single asset (image or video) stored as JSONB object: {url, type, alt, caption, order, size}. Note: Despite plural name, this stores a single asset object, not an array.';
