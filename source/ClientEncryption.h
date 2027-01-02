#ifndef UOX3_CLIENT_ENCRYPTION_H
#define UOX3_CLIENT_ENCRYPTION_H

#include <array>
#include <cstddef>
#include <cstdint>

// UO wire-protocol ciphers, not password storage or modern transport security.
// Protocol references: xRunUO's Scripts/Distro/Engines/Encryption and ModernUO-Edge.
// Twofish uses the public-domain algorithm by Bruce Schneier et al.; MD5 is RFC 1321.
namespace ClientEncryption
{
using Byte = std::uint8_t;
using Word = std::uint32_t;

inline Word RotateLeft( Word x, unsigned n ) { return ( x << n ) | ( x >> ( 32 - n )); }
inline Word RotateRight( Word x, unsigned n ) { return ( x >> n ) | ( x << ( 32 - n )); }
inline Word ReadLE( const Byte *p )
{
	return Word( p[0] ) | ( Word( p[1] ) << 8 ) | ( Word( p[2] ) << 16 ) | ( Word( p[3] ) << 24 );
}
inline void WriteLE( Byte *p, Word x )
{
	for( unsigned i = 0; i < 4; ++i ) p[i] = static_cast<Byte>( x >> ( 8 * i ));
}
inline Word SwapBytes( Word x )
{
	return ( x >> 24 ) | (( x >> 8 ) & 0xFF00u ) | (( x << 8 ) & 0xFF0000u ) | ( x << 24 );
}

class LoginCipher
{
	Word low, high, key1, key2;
public:
	LoginCipher( Word seed, Word major, Word minor, Word revision ) :
		low((( ~seed ^ 0x1357u ) << 16 ) | (( seed ^ 0xFFFFAAAAu ) & 0xFFFFu )),
		high((( seed ^ 0x43210000u ) >> 16 ) | (( ~seed ^ 0xABCDFFFFu ) & 0xFFFF0000u )),
		key1((( major << 23 ) | ( minor << 14 ) | ( revision << 4 )) ^ (( revision * revision ) << 9 ) ^
			( minor * minor ) ^ (( minor * 11 ) << 24 ) ^ (( revision * 7 ) << 19 ) ^ 0x2C13A5FDu ),
		key2((( major << 22 ) | ( revision << 13 ) | ( minor << 3 )) ^ (( revision * revision * 3 ) << 10 ) ^
			( minor * minor ) ^ (( minor * 13 ) << 23 ) ^ (( revision * 7 ) << 18 ) ^ 0xA31D527Fu ) {}

	void Decrypt( Byte *data, std::size_t length )
	{
		for( std::size_t i = 0; i < length; ++i )
		{
			data[i] ^= static_cast<Byte>( low );
			const Word oldLow = low, oldHigh = high;
			low = (( oldLow >> 1 ) | ( oldHigh << 31 )) ^ key2;
			const Word mixed = (( oldHigh >> 1 ) | ( oldLow << 31 )) ^ ( key1 - 1 );
			high = (( mixed >> 1 ) | ( oldLow << 31 )) ^ key1;
		}
	}
	Word RelaySeed( Word seed ) const { return seed ^ SwapBytes(( key1 + 1 ) ^ key2 ); }
};

// The fixed q permutations of Twofish, computed from its 4-bit tables.
inline Byte Q( unsigned which, Byte value )
{
	static constexpr Byte t[2][4][16] = {
		{{8,1,7,13,6,15,3,2,0,11,5,9,14,12,10,4}, {14,12,11,8,1,2,3,5,15,4,10,6,7,0,9,13},
		 {11,10,5,14,6,13,9,0,12,8,15,3,2,4,7,1}, {13,7,15,4,1,2,6,14,9,11,3,0,8,5,12,10}},
		{{2,8,11,13,15,7,6,14,3,1,9,4,0,10,12,5}, {1,14,2,11,4,12,3,7,6,13,10,5,15,9,0,8},
		 {4,12,7,5,1,6,9,10,0,14,13,8,2,11,3,15}, {11,9,5,1,12,3,13,14,6,4,7,15,2,0,8,10}}
	};
	unsigned a = value >> 4, b = value & 15;
	for( unsigned i = 0; i < 4; i += 2 )
	{
		const unsigned x = a ^ b;
		const unsigned y = a ^ (( b >> 1 ) | (( b & 1 ) << 3 )) ^ (( a << 3 ) & 8 );
		a = t[which][i][x]; b = t[which][i+1][y];
	}
	return static_cast<Byte>(( b << 4 ) | a );
}

inline Word Mds( Byte a, Byte b, Byte c, Byte d )
{
	const auto div2 = []( Word v ) { return ( v >> 1 ) ^ (( v & 1 ) ? 0xB4u : 0u ); };
	const auto div4 = [&]( Word v ) { return div2( div2( v )); };
	const auto x = [&]( Word v ) { return v ^ div4( v ); };
	const auto y = [&]( Word v ) { return v ^ div2( v ) ^ div4( v ); };
	return ( a ^ y(b) ^ x(c) ^ x(d) ) | (( x(a) ^ y(b) ^ y(c) ^ d ) << 8 ) |
		(( y(a) ^ x(b) ^ c ^ y(d) ) << 16 ) | (( y(a) ^ b ^ y(c) ^ x(d) ) << 24 );
}

inline Word H( Word value, Word first, Word second )
{
	static constexpr unsigned inner[4] = {0,1,0,1}, middle[4] = {0,0,1,1}, outer[4] = {1,0,1,0};
	Byte b[4];
	for( unsigned i = 0; i < 4; ++i )
	{
		const auto k0 = static_cast<Byte>( first >> ( 8 * i ));
		const auto k1 = static_cast<Byte>( second >> ( 8 * i ));
		b[i] = Q( outer[i], Q( middle[i], Q( inner[i], static_cast<Byte>( value >> ( 8 * i ))) ^ k1 ) ^ k0 );
	}
	return Mds( b[0], b[1], b[2], b[3] );
}

inline Word RsEncode( Word first, Word second )
{
	Word r = second;
	for( unsigned i = 0; i < 8; ++i )
	{
		if( i == 4 ) r ^= first;
		const Word b = r >> 24;
		const Word g2 = (( b << 1 ) ^ (( b & 128 ) ? 0x14Du : 0u )) & 255;
		const Word g3 = ( b >> 1 ) ^ (( b & 1 ) ? 0xA6u : 0u ) ^ g2;
		r = ( r << 8 ) ^ ( g3 << 24 ) ^ ( g2 << 16 ) ^ ( g3 << 8 ) ^ b;
	}
	return r;
}

// For UO's game stream the Twofish key is the four network-order seed bytes
// repeated four times, so all four little-endian key words are identical.
class Twofish
{
	std::array<Word, 40> keys{};
	Word sbox;
public:
	explicit Twofish( Word seed ) : sbox( RsEncode( SwapBytes( seed ), SwapBytes( seed )))
	{
		const Word word = SwapBytes( seed );
		for( unsigned i = 0; i < 20; ++i )
		{
			const Word a = H( i * 0x02020202u, word, word );
			const Word b = RotateLeft( H( i * 0x02020202u + 0x01010101u, word, word ), 8 );
			keys[2*i] = a + b;
			keys[2*i+1] = RotateLeft( a + 2*b, 9 );
		}
	}
	void EncryptBlock( Byte *block ) const
	{
		Word a = ReadLE( block ) ^ keys[0], b = ReadLE( block+4 ) ^ keys[1];
		Word c = ReadLE( block+8 ) ^ keys[2], d = ReadLE( block+12 ) ^ keys[3];
		for( unsigned round = 0; round < 16; round += 2 )
		{
			Word t0 = H( a, sbox, sbox ), t1 = H( RotateLeft( b, 8 ), sbox, sbox );
			c = RotateRight( c ^ ( t0 + t1 + keys[8+2*round] ), 1 );
			d = RotateLeft( d, 1 ) ^ ( t0 + 2*t1 + keys[9+2*round] );
			t0 = H( c, sbox, sbox ); t1 = H( RotateLeft( d, 8 ), sbox, sbox );
			a = RotateRight( a ^ ( t0 + t1 + keys[10+2*round] ), 1 );
			b = RotateLeft( b, 1 ) ^ ( t0 + 2*t1 + keys[11+2*round] );
		}
		WriteLE( block, c ^ keys[4] ); WriteLE( block+4, d ^ keys[5] );
		WriteLE( block+8, a ^ keys[6] ); WriteLE( block+12, b ^ keys[7] );
	}
};

// MD5 over the 256-byte game cipher table, including its fixed padding block.
inline std::array<Byte, 16> GameDigest( const std::array<Byte, 256> &table )
{
	static constexpr Word k[64] = {
		0xd76aa478,0xe8c7b756,0x242070db,0xc1bdceee,0xf57c0faf,0x4787c62a,0xa8304613,0xfd469501,
		0x698098d8,0x8b44f7af,0xffff5bb1,0x895cd7be,0x6b901122,0xfd987193,0xa679438e,0x49b40821,
		0xf61e2562,0xc040b340,0x265e5a51,0xe9b6c7aa,0xd62f105d,0x02441453,0xd8a1e681,0xe7d3fbc8,
		0x21e1cde6,0xc33707d6,0xf4d50d87,0x455a14ed,0xa9e3e905,0xfcefa3f8,0x676f02d9,0x8d2a4c8a,
		0xfffa3942,0x8771f681,0x6d9d6122,0xfde5380c,0xa4beea44,0x4bdecfa9,0xf6bb4b60,0xbebfbc70,
		0x289b7ec6,0xeaa127fa,0xd4ef3085,0x04881d05,0xd9d4d039,0xe6db99e5,0x1fa27cf8,0xc4ac5665,
		0xf4292244,0x432aff97,0xab9423a7,0xfc93a039,0x655b59c3,0x8f0ccc92,0xffeff47d,0x85845dd1,
		0x6fa87e4f,0xfe2ce6e0,0xa3014314,0x4e0811a1,0xf7537e82,0xbd3af235,0x2ad7d2bb,0xeb86d391
	};
	static constexpr unsigned shifts[4][4] = {{7,12,17,22},{5,9,14,20},{4,11,16,23},{6,10,15,21}};
	Word state[4] = {0x67452301u,0xefcdab89u,0x98badcfeu,0x10325476u};
	for( unsigned block = 0; block < 5; ++block )
	{
		Word m[16]{};
		if( block < 4 ) for( unsigned i = 0; i < 16; ++i ) m[i] = ReadLE( table.data()+block*64+i*4 );
		else { m[0] = 0x80; m[14] = 256*8; }
		Word a = state[0], b = state[1], c = state[2], d = state[3];
		for( unsigned i = 0; i < 64; ++i )
		{
			Word f; unsigned g;
			if( i < 16 ) { f = ( b & c ) | ( ~b & d ); g = i; }
			else if( i < 32 ) { f = ( d & b ) | ( ~d & c ); g = ( 5*i+1 ) & 15; }
			else if( i < 48 ) { f = b ^ c ^ d; g = ( 3*i+5 ) & 15; }
			else { f = c ^ ( b | ~d ); g = ( 7*i ) & 15; }
			const Word next = b + RotateLeft( a+f+k[i]+m[g], shifts[i/16][i%4] );
			a = d; d = c; c = b; b = next;
		}
		state[0] += a; state[1] += b; state[2] += c; state[3] += d;
	}
	std::array<Byte, 16> result{};
	for( unsigned i = 0; i < 4; ++i ) WriteLE( result.data()+4*i, state[i] );
	return result;
}

class GameCipher
{
	Twofish engine;
	std::array<Byte, 256> table{};
	std::array<Byte, 16> sendKey{};
	std::size_t recvPos = 0, sendPos = 0;
	void Refresh()
	{
		for( std::size_t i = 0; i < table.size(); i += 16 ) engine.EncryptBlock( table.data()+i );
		recvPos = 0;
	}
public:
	explicit GameCipher( Word seed ) : engine( seed )
	{
		for( std::size_t i = 0; i < table.size(); ++i ) table[i] = static_cast<Byte>( i );
		Refresh(); sendKey = GameDigest( table );
	}
	void Decrypt( Byte *data, std::size_t length )
	{
		for( std::size_t i = 0; i < length; ++i )
		{
			if( recvPos == table.size() ) Refresh();
			data[i] ^= table[recvPos++];
		}
	}
	void Encrypt( Byte *data, std::size_t length )
	{
		for( std::size_t i = 0; i < length; ++i ) { data[i] ^= sendKey[sendPos]; sendPos = ( sendPos+1 ) & 15; }
	}
};
}
#endif
