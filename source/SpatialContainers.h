#ifndef UOX3_SPATIAL_CONTAINERS_H
#define UOX3_SPATIAL_CONTAINERS_H

#include <algorithm>
#include <array>
#include <cstddef>
#include <unordered_map>
#include <vector>

class CMapRegion;

// Fixed-capacity result for the 3x3 map-cell neighborhood around an object.
// At most nine unique cells can be present, so this never needs a heap allocation.
class NearbyRegionList
{
public:
	using Storage = std::array<CMapRegion *, 9>;
	using iterator = Storage::iterator;
	using const_iterator = Storage::const_iterator;

	bool AddUnique( CMapRegion *region ) noexcept
	{
		if( region == nullptr || regionCount == regions.size() )
		{
			return false;
		}
		for( size_t index = 0; index < regionCount; ++index )
		{
			if( regions[index] == region )
			{
				return false;
			}
		}

		regions[regionCount++] = region;
		return true;
	}

	iterator begin() noexcept
	{
		return regions.begin();
	}

	iterator end() noexcept
	{
		return regions.begin() + static_cast<std::ptrdiff_t>( regionCount );
	}

	const_iterator begin() const noexcept
	{
		return regions.begin();
	}

	const_iterator end() const noexcept
	{
		return regions.begin() + static_cast<std::ptrdiff_t>( regionCount );
	}

	size_t size() const noexcept
	{
		return regionCount;
	}

	bool empty() const noexcept
	{
		return regionCount == 0;
	}

private:
	Storage regions{};
	size_t regionCount = 0;
};

// Dense pointer storage for entities inside a map cell. Iteration stays
// cache-friendly and the side index makes removal constant-time.
template <typename T>
class RegionObjectList
{
public:
	const std::vector<T>& collection() const noexcept
	{
		return objects;
	}

	size_t Num() const noexcept
	{
		return objects.size();
	}

	bool empty() const noexcept
	{
		return objects.empty();
	}

	void Clear()
	{
		objects.clear();
		objectIndices.clear();
	}

	bool Add( T object, bool /*checkForExisting*/ = true )
	{
		if( objectIndices.find( object ) != objectIndices.end() )
		{
			return false;
		}

		const size_t index = objects.size();
		objects.push_back( object );
		objectIndices[object] = index;
		return true;
	}

	bool Remove( T object )
	{
		const auto found = objectIndices.find( object );
		if( found == objectIndices.end() )
		{
			return false;
		}

		const size_t index = found->second;
		const size_t lastIndex = objects.size() - 1;
		if( index != lastIndex )
		{
			objects[index] = objects[lastIndex];
			objectIndices[objects[index]] = index;
		}
		objects.pop_back();
		objectIndices.erase( found );

		return true;
	}

	void Reverse()
	{
		std::reverse( objects.begin(), objects.end() );
		RebuildIndices();
	}

private:
	void RebuildIndices()
	{
		for( size_t index = 0; index < objects.size(); ++index )
		{
			objectIndices[objects[index]] = index;
		}
	}

	std::vector<T> objects;
	std::unordered_map<T, size_t> objectIndices;
};

#endif // UOX3_SPATIAL_CONTAINERS_H
