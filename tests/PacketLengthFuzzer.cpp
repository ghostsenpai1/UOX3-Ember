#include "PacketIO.h"

#include <cstddef>
#include <cstdint>

extern "C" int LLVMFuzzerTestOneInput( const std::uint8_t *data, std::size_t size )
{
	if( size < 7 )
	{
		return 0;
	}

	const std::size_t declared = ( static_cast<std::size_t>( data[0] ) << 8 ) | data[1];
	const std::size_t minimum = data[2];
	const std::size_t capacity = ( static_cast<std::size_t>( data[3] ) << 8 ) | data[4];
	const std::size_t buffered = ( static_cast<std::size_t>( data[5] ) << 8 ) | data[6];
	const auto validation = PacketIO::ValidatePacketLength( declared, minimum, capacity, buffered );
	const bool expected = declared >= minimum && declared <= capacity && declared >= buffered;

	if( static_cast<bool>( validation ) != expected )
	{
		__builtin_trap();
	}
	return 0;
}
