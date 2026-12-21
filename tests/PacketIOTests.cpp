#include "PacketIO.h"

#include <array>
#include <cstdint>
#include <iostream>
#include <random>
#include <stdexcept>
#include <string_view>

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

void TestPacketLengths()
{
	using PacketIO::LengthError;

	Expect( static_cast<bool>( PacketIO::ValidatePacketLength( 3, 3, 4096 )), "three-byte packet header is valid" );
	Expect( static_cast<bool>( PacketIO::ValidatePacketLength( 4096, 3, 4096 )), "packet at capacity is valid" );
	Expect(
		PacketIO::ValidatePacketLength( 2, 3, 4096 ).error == LengthError::BelowMinimum,
		"packet shorter than its header is rejected" );
	Expect(
		PacketIO::ValidatePacketLength( 4097, 3, 4096 ).error == LengthError::AboveCapacity,
		"packet larger than the fixed receive buffer is rejected" );
	Expect(
		PacketIO::ValidatePacketLength( 7, 3, 4096, 8 ).error == LengthError::BehindBufferedData,
		"declared length cannot move behind buffered data" );

	Expect(
		PacketIO::ValidatePacketLength( 8, 9, 4096 ).error == LengthError::BelowMinimum,
		"ASCII speech without a terminator is rejected" );
	Expect( static_cast<bool>( PacketIO::ValidatePacketLength( 9, 9, 4096 )), "minimum ASCII speech packet is valid" );
	Expect(
		PacketIO::ValidatePacketLength( 13, 14, 4096 ).error == LengthError::BelowMinimum,
		"Unicode speech without a terminator is rejected" );
	Expect( static_cast<bool>( PacketIO::ValidatePacketLength( 14, 14, 4096 )), "minimum Unicode speech packet is valid" );
}

void TestOutputQueuePreservesPartialSends()
{
	PacketIO::ByteQueue queue;
	const std::array<std::uint8_t, 6> first = { 1, 2, 3, 4, 5, 6 };
	queue.Append( first.data(), first.size() );
	queue.Consume( 2 );

	Expect( queue.Size() == 4, "partial send leaves the unsent byte count queued" );
	Expect( queue.Data()[0] == 3 && queue.Data()[3] == 6, "partial send preserves the exact unsent tail" );

	const std::array<std::uint8_t, 3> second = { 7, 8, 9 };
	queue.Append( second.data(), second.size() );
	Expect( queue.Size() == 7, "new packets append after an unsent tail" );
	Expect( queue.Data()[0] == 3 && queue.Data()[6] == 9, "queue ordering survives append after partial send" );

	queue.Consume( queue.Size() );
	Expect( queue.Empty() && queue.Data() == nullptr, "fully sent queue resets to empty" );

	bool threw = false;
	try
	{
		queue.Consume( 1 );
	}
	catch( const std::out_of_range& )
	{
		threw = true;
	}
	Expect( threw, "queue rejects consuming bytes that were never sent" );
}

void FuzzPacketLengthsDeterministically()
{
	std::mt19937_64 random( 0x554F5833454D4245ULL );
	std::uniform_int_distribution<std::size_t> value( 0, 65535 );

	for( std::size_t iteration = 0; iteration < 100000; ++iteration )
	{
		const std::size_t declared = value( random );
		const std::size_t minimum = value( random ) % 64;
		const std::size_t capacity = 4096;
		const std::size_t buffered = value( random ) % ( capacity + 1 );
		const bool expected = declared >= minimum && declared <= capacity && declared >= buffered;
		Expect(
			static_cast<bool>( PacketIO::ValidatePacketLength( declared, minimum, capacity, buffered )) == expected,
			"fuzzed packet length classification matches its safety invariants" );
	}
}
}

int main()
{
	TestPacketLengths();
	TestOutputQueuePreservesPartialSends();
	FuzzPacketLengthsDeterministically();

	if( failures != 0 )
	{
		std::cerr << failures << " packet I/O test(s) failed\n";
		return 1;
	}

	std::cout << "Packet I/O tests passed\n";
	return 0;
}
