#include "PacketIO.h"

#include <algorithm>
#include <stdexcept>

namespace PacketIO
{
LengthValidation ValidatePacketLength(
	std::size_t declaredLength,
	std::size_t minimumLength,
	std::size_t capacity,
	std::size_t bufferedLength ) noexcept
{
	if( declaredLength < minimumLength )
	{
		return { LengthError::BelowMinimum };
	}
	if( declaredLength > capacity )
	{
		return { LengthError::AboveCapacity };
	}
	if( declaredLength < bufferedLength )
	{
		return { LengthError::BehindBufferedData };
	}
	return {};
}

const char *LengthErrorMessage( LengthError error ) noexcept
{
	switch( error )
	{
		case LengthError::None:
			return "valid packet length";
		case LengthError::BelowMinimum:
			return "packet length is below the required minimum";
		case LengthError::AboveCapacity:
			return "packet length exceeds the receive buffer capacity";
		case LengthError::BehindBufferedData:
			return "packet length is smaller than the data already buffered";
	}
	return "unknown packet length error";
}

void ByteQueue::Append( const std::uint8_t *data, std::size_t length )
{
	if( length == 0 )
	{
		return;
	}
	if( data == nullptr )
	{
		throw std::invalid_argument( "Cannot append a null packet buffer" );
	}

	Compact();
	storage.insert( storage.end(), data, data + length );
}

void ByteQueue::Consume( std::size_t length )
{
	if( length > Size() )
	{
		throw std::out_of_range( "Cannot consume more bytes than the packet queue contains" );
	}

	readOffset += length;
	if( readOffset == storage.size() )
	{
		Clear();
	}
	else if( readOffset >= 4096 && readOffset >= storage.size() / 2 )
	{
		Compact();
	}
}

void ByteQueue::Clear() noexcept
{
	storage.clear();
	readOffset = 0;
}

const std::uint8_t *ByteQueue::Data() const noexcept
{
	return Empty() ? nullptr : storage.data() + readOffset;
}

std::size_t ByteQueue::Size() const noexcept
{
	return storage.size() - readOffset;
}

bool ByteQueue::Empty() const noexcept
{
	return Size() == 0;
}

void ByteQueue::Compact()
{
	if( readOffset == 0 )
	{
		return;
	}

	storage.erase( storage.begin(), storage.begin() + static_cast<std::ptrdiff_t>( readOffset ));
	readOffset = 0;
}
}
