#ifndef UOX3_PACKET_IO_H
#define UOX3_PACKET_IO_H

#include <cstddef>
#include <cstdint>
#include <vector>

namespace PacketIO
{
enum class LengthError : std::uint8_t
{
	None,
	BelowMinimum,
	AboveCapacity,
	BehindBufferedData
};

struct LengthValidation
{
	LengthError error = LengthError::None;

	explicit operator bool() const noexcept
	{
		return error == LengthError::None;
	}
};

LengthValidation ValidatePacketLength(
	std::size_t declaredLength,
	std::size_t minimumLength,
	std::size_t capacity,
	std::size_t bufferedLength = 0 ) noexcept;

const char *LengthErrorMessage( LengthError error ) noexcept;

class ByteQueue
{
public:
	void Append( const std::uint8_t *data, std::size_t length );
	void Consume( std::size_t length );
	void Clear() noexcept;

	const std::uint8_t *Data() const noexcept;
	std::size_t Size() const noexcept;
	bool Empty() const noexcept;

private:
	void Compact();

	std::vector<std::uint8_t> storage;
	std::size_t readOffset = 0;
};
}

#endif // UOX3_PACKET_IO_H
