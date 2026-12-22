#include "SimulationScheduler.h"

#include <chrono>
#include <iostream>
#include <string_view>

namespace
{
using namespace std::chrono_literals;
using Clock = SimulationScheduler::Clock;

int failures = 0;

void Expect( bool condition, std::string_view message )
{
	if( !condition )
	{
		std::cerr << "FAILED: " << message << '\n';
		++failures;
	}
}

void TestStableActiveCadence()
{
	SimulationScheduler scheduler( 5ms, 90ms );
	const Clock::time_point start{};
	Expect( scheduler.NextTickDeadline( true, start ) == start, "first active tick runs immediately" );
	Expect( scheduler.NextTickDeadline( true, start + 1ms ) == start + 5ms, "active ticks keep a stable deadline" );
	Expect( scheduler.NextTickDeadline( true, start + 6ms ) == start + 10ms, "minor lateness does not add drift" );
}

void TestOverrunDropsCatchUpTicks()
{
	SimulationScheduler scheduler( 5ms, 90ms );
	const Clock::time_point start{};
	scheduler.NextTickDeadline( true, start );
	Expect( scheduler.NextTickDeadline( true, start + 20ms ) == start + 20ms, "overrun resumes without a catch-up burst" );
	Expect( scheduler.NextTickDeadline( true, start + 21ms ) == start + 25ms, "cadence restarts from the overrun" );
}

void TestPlayerStateChangeAppliesNewCadenceImmediately()
{
	SimulationScheduler scheduler( 5ms, 90ms );
	const Clock::time_point start{};
	scheduler.NextTickDeadline( true, start );
	Expect( scheduler.NextTickDeadline( false, start + 2ms ) == start + 2ms, "idle transition does not stall the current tick" );
	Expect( scheduler.NextTickDeadline( false, start + 3ms ) == start + 92ms, "idle cadence is used after the transition" );
}

void TestDeadlineTimer()
{
	DeadlineTimer timer;
	const Clock::time_point start{};
	Expect( timer.IsDue( start ), "an unarmed deadline is immediately due" );
	timer.ScheduleAfter( start, 50ms );
	Expect( !timer.IsDue( start + 49ms ), "deadline waits for its interval" );
	Expect( timer.IsDue( start + 50ms ), "deadline fires at its target" );
	timer.Clear();
	Expect( timer.IsDue( start ), "cleared deadline becomes immediately due" );
}
}

int main()
{
	TestStableActiveCadence();
	TestOverrunDropsCatchUpTicks();
	TestPlayerStateChangeAppliesNewCadenceImmediately();
	TestDeadlineTimer();

	if( failures != 0 )
	{
		std::cerr << failures << " simulation scheduler test(s) failed\n";
		return 1;
	}

	std::cout << "Simulation scheduler tests passed\n";
	return 0;
}
