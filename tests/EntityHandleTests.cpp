#include "EntityHandle.h"

#include <iostream>
#include <string_view>

namespace
{
struct TestEntity
{
	int value = 0;
};

int failures = 0;

void Expect( bool condition, std::string_view message )
{
	if( !condition )
	{
		std::cerr << "FAILED: " << message << '\n';
		++failures;
	}
}

void TestLifetimeAndGenerationChecks()
{
	EntityRegistry<TestEntity> registry;
	TestEntity first;
	TestEntity replacement;

	registry.Track( &first );
	Expect( registry.IsTracked( &first ), "blank entity lifetime is tracked" );
	Expect( !registry.HandleFor( &first ), "blank entity has no serial handle" );

	const EntityHandle firstHandle = registry.Register( &first, 100, OT_CHAR );
	Expect( static_cast<bool>( firstHandle ), "registered entity gets a valid handle" );
	Expect( registry.Resolve( firstHandle ) == &first, "valid handle resolves to its entity" );

	registry.Unregister( &first );
	Expect( registry.IsTracked( &first ), "unregistered entity remains lifetime-tracked" );
	Expect( registry.Resolve( firstHandle ) == nullptr, "unregistered handle no longer resolves" );

	const EntityHandle secondGeneration = registry.Register( &first, 100, OT_CHAR );
	Expect( secondGeneration.generation != firstHandle.generation, "serial reuse advances the generation" );
	Expect( registry.Resolve( firstHandle ) == nullptr, "stale generation cannot resolve" );
	Expect( registry.Resolve( secondGeneration ) == &first, "new generation resolves" );

	const EntityHandle movedHandle = registry.Register( &first, 101, OT_CHAR );
	Expect( registry.Resolve( secondGeneration ) == nullptr, "moving an entity removes its old serial entry" );
	Expect( registry.Resolve( movedHandle ) == &first, "moved entity resolves at its new serial" );

	const EntityHandle replacementHandle = registry.Register( &replacement, 101, OT_CHAR );
	Expect( registry.Resolve( movedHandle ) == nullptr, "replacement invalidates the prior entity handle" );
	Expect( registry.Resolve( replacementHandle ) == &replacement, "replacement handle resolves correctly" );
	Expect( !registry.HandleFor( &first ), "replaced entity no longer advertises a live handle" );

	registry.Forget( &replacement );
	Expect( !registry.IsTracked( &replacement ), "forgotten entity address is no longer trusted" );
	Expect( registry.Resolve( replacementHandle ) == nullptr, "forgotten entity handle cannot resolve" );
}
}

int main()
{
	TestLifetimeAndGenerationChecks();

	if( failures != 0 )
	{
		std::cerr << failures << " entity handle test(s) failed\n";
		return 1;
	}

	std::cout << "Entity handle tests passed\n";
	return 0;
}
