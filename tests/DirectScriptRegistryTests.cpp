#include "DirectScriptRegistry.h"

#include <iostream>
#include <string_view>

namespace
{
struct TestScript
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

void TestDirectLookupAndDuplicatePriority()
{
	DirectScriptRegistry<TestScript> registry;
	TestScript first{ 1 };
	TestScript duplicate{ 2 };

	Expect( registry.Get( 42 ) == nullptr, "an unused script id is empty" );
	Expect( registry.Register( 42, &first ), "a script registers in its direct slot" );
	Expect( registry.Get( 42 ) == &first, "a registered script is returned directly" );
	Expect( !registry.Register( 42, &duplicate ), "the first section keeps duplicate-id priority" );
	Expect( registry.Get( 42 ) == &first, "a duplicate registration does not replace the first script" );
	registry.Assign( 42, &duplicate );
	Expect( registry.Get( 42 ) == &duplicate, "an explicit higher-priority assignment replaces the slot" );
	Expect( !registry.Register( 43, nullptr ), "null scripts are not registered" );
	Expect( registry.Register( 0xFFFF, &first ), "the highest script id has a valid direct slot" );
	Expect( registry.Get( 0xFFFF ) == &first, "the highest script id resolves directly" );
}

void TestReloadInvalidationAndGeneration()
{
	DirectScriptRegistry<TestScript> registry;
	TestScript original{ 1 };
	TestScript replacement{ 2 };

	registry.Register( 100, &original );
	const auto initialGeneration = registry.Generation();
	registry.Remove( 100 );
	Expect( registry.Get( 100 ) == nullptr, "removing a script invalidates its direct slot" );
	Expect( registry.Generation() != initialGeneration, "removing a script changes the registry generation" );

	registry.Register( 100, &replacement );
	registry.BeginRebuild();
	Expect( registry.Get( 100 ) == nullptr, "a rebuild clears stale script pointers" );
	registry.Register( 100, &replacement );
	const auto beforeFinish = registry.Generation();
	registry.FinishRebuild();
	Expect( registry.Get( 100 ) == &replacement, "a rebuilt slot resolves to the replacement script" );
	Expect( registry.Generation() != beforeFinish, "finishing a rebuild changes the registry generation" );

	const auto beforeClear = registry.Generation();
	registry.Clear();
	Expect( registry.Get( 100 ) == nullptr, "clearing the registry removes every script" );
	Expect( registry.Generation() != beforeClear, "clearing the registry changes its generation" );
}
}

int main()
{
	TestDirectLookupAndDuplicatePriority();
	TestReloadInvalidationAndGeneration();

	if( failures != 0 )
	{
		std::cerr << failures << " direct script registry test(s) failed\n";
		return 1;
	}

	std::cout << "Direct script registry tests passed\n";
	return 0;
}
