#include "SpatialContainers.h"

#include <array>
#include <iostream>
#include <string_view>

class CMapRegion
{
};

namespace
{
int failures = 0;

void Expect( bool condition, std::string_view message )
{
	if( !condition )
	{
		std::cerr << "FAILED: " << message << '\n';
		++failures;
	}
}

void TestNearbyRegionsAreFixedAndUnique()
{
	CMapRegion first;
	CMapRegion second;
	NearbyRegionList nearby;

	Expect( nearby.empty(), "new nearby-region result is empty" );
	Expect( !nearby.AddUnique( nullptr ), "null regions are ignored" );
	Expect( nearby.AddUnique( &first ), "first region is added" );
	Expect( nearby.AddUnique( &second ), "second region is added" );
	Expect( !nearby.AddUnique( &first ), "duplicate overflow or boundary region is ignored" );
	Expect( nearby.size() == 2, "only unique regions are retained" );

	auto region = nearby.begin();
	Expect( *region++ == &first && *region == &second, "nearby-region order is stable" );
	Expect( nearby.end() - nearby.begin() == 2, "iteration stops at the populated count" );

	std::array<CMapRegion, 8> additionalRegions;
	for( CMapRegion& additional : additionalRegions )
	{
		nearby.AddUnique( &additional );
	}
	Expect( nearby.size() == 9, "nearby-region result is capped at the complete 3x3 neighborhood" );
	CMapRegion overflowRegion;
	Expect( !nearby.AddUnique( &overflowRegion ), "full nearby-region result rejects further entries" );
}

void TestDenseRegionStorage()
{
	int first = 1;
	int second = 2;
	int third = 3;
	RegionObjectList<int *> objects;

	Expect( objects.Add( &first ), "first object is added" );
	Expect( objects.Add( &second ), "second object is added" );
	Expect( objects.Add( &third ), "third object is added" );
	Expect( !objects.Add( &second ), "duplicate object is rejected" );
	Expect( objects.Num() == 3, "dense storage reports its object count" );

	Expect( objects.Remove( &second ), "middle object is removed" );
	Expect( objects.Num() == 2, "swap-erase keeps storage dense" );
	Expect(
		objects.collection()[0] == &first && objects.collection()[1] == &third,
		"swap-erase moves the last object into the removed slot" );
	Expect( !objects.Remove( &second ), "removed object is no longer indexed" );

	objects.Reverse();
	Expect( objects.collection()[0] == &third, "dense storage can be reversed" );
	Expect( objects.Remove( &third ), "index mapping survives reversal" );
	Expect( objects.Remove( &first ) && objects.empty(), "all objects can be removed" );

	std::array<int, 128> values{};
	for( int& value : values )
	{
		Expect( objects.Add( &value ), "bulk object is added" );
	}
	for( size_t index = 0; index < values.size(); index += 2 )
	{
		Expect( objects.Remove( &values[index] ), "bulk swap-removal succeeds" );
	}
	Expect( objects.Num() == values.size() / 2, "bulk swap-removal retains the expected count" );
	for( size_t index = 1; index < values.size(); index += 2 )
	{
		Expect( objects.Remove( &values[index] ), "remaining indexed object can be removed" );
	}
	Expect( objects.empty(), "dense region storage is empty after bulk removals" );
}
}

int main()
{
	TestNearbyRegionsAreFixedAndUnique();
	TestDenseRegionStorage();

	if( failures != 0 )
	{
		std::cerr << failures << " spatial container test(s) failed\n";
		return 1;
	}

	std::cout << "Spatial container tests passed\n";
	return 0;
}
