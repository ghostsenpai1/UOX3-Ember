#ifndef UOX3_SIMULATION_SCHEDULER_H
#define UOX3_SIMULATION_SCHEDULER_H

#include <chrono>
#include <thread>

class DeadlineTimer
{
public:
	using Clock = std::chrono::steady_clock;
	using TimePoint = Clock::time_point;

	auto IsDue( TimePoint now ) const -> bool
	{
		return !scheduled || now >= deadline;
	}

	template<typename Rep, typename Period>
	void ScheduleAfter( TimePoint now, std::chrono::duration<Rep, Period> delay )
	{
		deadline = now + std::chrono::duration_cast<Clock::duration>( delay );
		scheduled = true;
	}

	void Clear()
	{
		scheduled = false;
	}

private:
	TimePoint deadline{};
	bool scheduled = false;
};

class SimulationScheduler
{
public:
	using Clock = std::chrono::steady_clock;
	using TimePoint = Clock::time_point;

	SimulationScheduler( std::chrono::milliseconds activeInterval, std::chrono::milliseconds idleInterval ) :
		activeTickInterval( activeInterval ), idleTickInterval( idleInterval )
	{
	}

	auto NextTickDeadline( bool hasPlayers, TimePoint now ) -> TimePoint
	{
		const auto interval = hasPlayers ? activeTickInterval : idleTickInterval;
		if( !scheduled || hasPlayers != previousPlayerState )
		{
			nextTick = now;
			scheduled = true;
		}
		else if( now > nextTick )
		{
			// Drop missed ticks instead of running a catch-up burst after an overrun.
			nextTick = now;
		}

		previousPlayerState = hasPlayers;
		const auto deadline = nextTick;
		nextTick += interval;
		return deadline;
	}

	void WaitForNextTick( bool hasPlayers )
	{
		const auto now = Clock::now();
		const auto deadline = NextTickDeadline( hasPlayers, now );
		if( deadline > now )
		{
			std::this_thread::sleep_until( deadline );
		}
	}

private:
	std::chrono::milliseconds activeTickInterval;
	std::chrono::milliseconds idleTickInterval;
	TimePoint nextTick{};
	bool scheduled = false;
	bool previousPlayerState = false;
};

#endif // UOX3_SIMULATION_SCHEDULER_H
