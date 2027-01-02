//o------------------------------------------------------------------------------------------------o
//|	File		-	books.cpp
//|	Date		-	12/05/1999
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Writable and Pre-Defined Book Handling
//o------------------------------------------------------------------------------------------------o
//| Changes		-	Version History
//|
//|					0.9			12/05/1999
//|					Initial implimentation
//|
//|					1.0			12/07/1999
//|					Wrapped everything in a class, added customizable number of max-pages
//|
//|					1.1			12/12/1999
//|					Nasty bug fixed (item # used as "key" instead of serial #) and a few very small bugfixes
//|
//|					2.0			5th November, 2005
//|					Rewrote much of the original .bok handling to improve performance
//|					Fixed several issues with the fstream handling to ensure validity of data from .bok files.
//|					Slimmed down the cBook class making use of packet classes for handling data from the client.
//|					Added support for the new book header packet removing support for the old book header packet.
//o------------------------------------------------------------------------------------------------o
#include "uox3.h"
#include "books.h"
#include "CJSMapping.h"
#include "cScript.h"
#include "CPacketSend.h"
#include "StringUtility.hpp"
#include "osunique.hpp"
#include "AtomicFile.h"
#include <algorithm>
#include <utility>

using namespace std::string_literals;

CBooks *Books = nullptr;

bool CheckItemRange( CChar *mChar, CItem *i );

namespace
{
	constexpr size_t BookHeaderSize = 96;
	constexpr size_t ClassicBookLines = 8, ClassicBookLineBytes = 34;
	constexpr size_t EnhancedBookLines = 19, EnhancedBookLineBytes = 320;
	struct BookLayout
	{
		size_t lines = ClassicBookLines, bytes = ClassicBookLineBytes;
		size_t PageBytes() const { return lines * bytes; }
	};
	bool GetBookLayout( size_t size, size_t pages, BookLayout &layout )
	{
		if( pages == 0 || pages > 255 ) return false;
		if( size == BookHeaderSize + pages * ClassicBookLines * ClassicBookLineBytes ) { layout = {}; return true; }
		if( size == BookHeaderSize + pages * EnhancedBookLines * EnhancedBookLineBytes )
		{
			layout = { EnhancedBookLines, EnhancedBookLineBytes }; return true;
		}
		return false;
	}
	std::vector<std::string> ReadBookPage( const std::string &data, const BookLayout &layout, size_t page, bool enhanced )
	{
		std::vector<std::string> lines;
		for( size_t line = 0; line < ( enhanced ? layout.lines : std::min( layout.lines, ClassicBookLines )); ++line )
		{
			const size_t offset = BookHeaderSize + page * layout.PageBytes() + line * layout.bytes;
			std::string value = data.substr( offset, layout.bytes );
			if( const auto end = value.find( '\0' ); end != std::string::npos ) value.resize( end );
			lines.push_back( std::move( value ));
		}
		while( !lines.empty() && lines.back().empty() ) lines.pop_back();
		return lines;
	}
	bool LoadWritableBook( const std::string &filename, std::string &data, UI16 &pages, BookLayout &layout )
	{
		std::ifstream file( filename, std::ios::binary | std::ios::ate );
		if( !file ) return false;
		const auto size = file.tellg();
		if( size < static_cast<std::streamoff>( BookHeaderSize ) || size > static_cast<std::streamoff>( BookHeaderSize + 255 * EnhancedBookLines * EnhancedBookLineBytes )) return false;
		data.resize( static_cast<size_t>( size ));
		file.seekg( 0 );
		if( !file.read( data.data(), static_cast<std::streamsize>( data.size() ))) return false;
		pages = static_cast<UI16>(( static_cast<unsigned char>( data[94] ) << 8 ) | static_cast<unsigned char>( data[95] ));
		return GetBookLayout( data.size(), pages, layout );
	}
	void SendWritablePage( CSocket *socket, CItem *book, UI16 page, const std::vector<std::string> &lines )
	{
		CPBookPage packet;
		packet.Serial( book->GetSerial() );
		packet.NewPage( page, &lines );
		packet.Finalize();
		socket->Send( &packet );
	}
	bool CanAccessBook( CSocket *socket, CItem *book )
	{
		if( socket == nullptr || !ValidateObject( book ) || book->GetType() != IT_BOOK ) return false;
		CChar *player = socket->CurrcharObj();
		if( !ValidateObject( player ) || player->IsDead() || !CheckItemRange( player, book )) return false;
		if( player->IsGM() || player->IsCounselor() ) return true;
		if( !CheckItemLineOfSight( player, book )) return false;
		CChar *owner = FindItemOwner( book );
		if( ValidateObject( owner ) && owner != player ) return false;
		return book->GetMultiObj() == nullptr || book->GetMultiObj() == player->GetMultiObj() || owner == player;
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CPINewBookHeader::Handle()
//|	Date		-	11/5/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Updates the .bok file with changes to the author or title
//o------------------------------------------------------------------------------------------------o
bool CPINewBookHeader::Handle( void )
{
	if( tSock != nullptr )
	{
		const SERIAL bookSer = tSock->GetDWord( 3 );
		CItem *mBook = CalcItemObjFromSer( bookSer );
		if( !CanAccessBook( tSock, mBook ) || mBook->GetTempVar( CITV_MOREX ) != 666 || tSock->InLength() < 15 )
			return true;

		const size_t packetLength = tSock->GetWord( 1 );
		if( packetLength < 15 || packetLength > static_cast<size_t>( tSock->InLength() )) return true;
		const size_t titleLen = tSock->GetWord( 11 );
		if( titleLen > packetLength - 15 ) return true;
		const size_t authorLen = tSock->GetWord( 13 + titleLen );
		if( authorLen > packetLength - 15 - titleLen ) return true;

		const std::string fileName = cwmWorldState->ServerData()->Directory( CSDDP_BOOKS ) + oldstrutil::number( bookSer, 16 ) + std::string( ".bok" );

		if( !FileExists( fileName ))
		{
			Books->CreateBook( fileName, tSock->CurrcharObj(), mBook );
		}

		std::fstream file( fileName.c_str(), std::ios::in | std::ios::out | std::ios::binary );

		if( file.is_open() )	// If it isn't open now, our create and open failed
		{
			char titleBuff[62];
			char authBuff[32];

			memset( titleBuff, 0x00, 62 );
			memset( authBuff, 0x00, 32 );

			memcpy( titleBuff, &tSock->Buffer()[13], ( titleLen > 61 ? 61 : titleLen ));
			memcpy( authBuff, &tSock->Buffer()[15 + titleLen], ( authorLen > 31 ? 31 : authorLen ));

			mBook->SetName( titleBuff );

			file.seekp( 0, std::ios::beg );
			if( !file.fail() )
			{
				file.write( titleBuff, 62 );
				file.write( authBuff, 32 );

				if( file.fail() )
				{
					Console.Error( oldstrutil::format( "Couldn't write to book file %s", fileName.c_str() ));
				}
			}
			else
			{
				Console.Error( oldstrutil::format( "Failed to seek to book file %s", fileName.c_str() ));
			}
			file.close();
		}
		else
		{
			Console.Error( oldstrutil::format( "Couldn't write to book file %s for book 0x%X", fileName.c_str(), bookSer) );
		}
	}
	return true;
}

// Predefined book content and packets are owned by core JavaScript script 6.
auto CBooks::OpenPreDefBook( CSocket *mSock, CItem *i ) -> void
{
	if( mSock && ValidateObject( i ) && JSMapping )
	{
		if( auto bookScript = JSMapping->GetScript( 6 ))
			bookScript->OnUseChecked( mSock->CurrcharObj(), i );
	}
}
//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBooks::OpenBook()
//|	Date		-	11/5/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Opens Writable books based on their .bok file
//o------------------------------------------------------------------------------------------------o
void CBooks::OpenBook( CSocket *mSock, CItem *mBook, bool isWriteable )
{
	if( mSock != nullptr )
	{
		CPNewBookHeader bInfo;
		bInfo.Serial( mBook->GetSerial() );

		UI16 numPages = 0;

		std::string bookTitle, bookAuthor;
		std::vector<std::vector<std::string>> savedPages;
		const std::string fileName = cwmWorldState->ServerData()->Directory( CSDDP_BOOKS ) + oldstrutil::number( mBook->GetSerial(), 16 ) + std::string( ".bok" );

		if( FileExists( fileName ))
		{
			std::string data;
			BookLayout layout;
			if( !LoadWritableBook( fileName, data, numPages, layout ))
			{
				Console.Error( "Invalid writable book: " + fileName );
				return;
			}
			bookTitle = data.substr( 0, 62 );
			bookAuthor = data.substr( 62, 32 );
			bookTitle.resize( std::min( bookTitle.size(), bookTitle.find( '\0' )));
			bookAuthor.resize( std::min( bookAuthor.size(), bookAuthor.find( '\0' )));
			savedPages.reserve( numPages );
			for( UI16 page = 0; page < numPages; ++page )
				savedPages.push_back( ReadBookPage( data, layout, page, mSock->IsEnhancedClient() ));
		}
		else
		{
			numPages = static_cast<UI16>( mBook->GetTempVar( CITV_MOREY ));
			if( numPages < 1 || numPages > 255 ) numPages = 16;
			savedPages.resize( numPages );
		}
		if( bookAuthor.empty() )
		{
			CChar *mChar = mSock->CurrcharObj();
			if( ValidateObject( mChar ))
			{
				bookAuthor = mChar->GetName();
			}
		}
		if( bookTitle.empty() )
		{
			bookTitle = "a book";
		}

		bInfo.Pages( numPages );

		if( isWriteable )
		{
			bInfo.Flag1( 1 );
			bInfo.Flag2( 1 );
		}
		else
		{
			bInfo.Flag1( 1 );
			bInfo.Flag2( 0 );
		}

		bInfo.Author( bookAuthor );
		bInfo.Title( bookTitle );

		bInfo.Finalize();
		mSock->Send( &bInfo );

		// Send all pages, including blank ones. EC pages can be considerably larger.
		const size_t batchSize = mSock->IsEnhancedClient() ? 8 : 16;
		for( size_t first = 0; first < savedPages.size(); first += batchSize )
		{
			CPBookPage packet;
			packet.Serial( mBook->GetSerial() );
			for( size_t page = first; page < std::min( first + batchSize, savedPages.size() ); ++page )
				packet.NewPage( static_cast<SI16>( page + 1 ), &savedPages[page] );
			packet.Finalize();
			mSock->Send( &packet );
		}
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CPIBookPage::Handle()
//|	Date		-	11/5/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Updates the .bok file with changes made on a specific page.
//o------------------------------------------------------------------------------------------------o
bool CPIBookPage::Handle( void )
{
	if( tSock != nullptr )
	{
		CItem *mBook = CalcItemObjFromSer( tSock->GetDWord( 3 ));
		if( !CanAccessBook( tSock, mBook ) ||
			tSock->InLength() < 13 || tSock->GetWord( 1 ) < 13 || tSock->GetWord( 1 ) > tSock->InLength() )
			return true;

		const bool writable = mBook->GetTempVar( CITV_MOREX ) == 666;
		if( !writable && mBook->GetTempVar( CITV_MOREX ) != 999 )
		{
			if( mBook->GetTempVar( CITV_MOREX ) != 999 && JSMapping )
			{
				if( auto bookScript = JSMapping->GetScript( 6 ))
					bookScript->OnPacketReceive( tSock, 0x66 );
			}
			return true;
		}

		const std::string fileName = cwmWorldState->ServerData()->Directory( CSDDP_BOOKS ) + oldstrutil::number( mBook->GetSerial(), 16 ) + std::string( ".bok" );
		const UI16 pageCount = tSock->GetWord( 7 );
		if( pageCount == 0 || pageCount > 255 ) return true;
		const size_t packetLength = tSock->GetWord( 1 );
		const bool enhanced = tSock->IsEnhancedClient();
		struct BookPageUpdate
		{
			UI16 number;
			bool request = false;
			std::vector<std::string> lines;
		};
		std::vector<BookPageUpdate> updates;
		updates.reserve( pageCount );
		size_t offset = 9;
		for( UI16 page = 0; page < pageCount; ++page )
		{
			if( offset + 4 > packetLength ) return true;
			BookPageUpdate update{};
			update.number = tSock->GetWord( offset );
			const UI16 totalLines = tSock->GetWord( offset + 2 );
			offset += 4;
			if( update.number == 0 || update.number > 255 ) return true;
			if( totalLines == 0xFFFF )
			{
				update.request = true;
				updates.push_back( std::move( update ));
				continue;
			}
			if( !writable || totalLines > ( enhanced ? EnhancedBookLines : ClassicBookLines )) return true;
			for( UI16 line = 0; line < totalLines; ++line )
			{
				const size_t start = offset;
				while( offset < packetLength && tSock->GetByte( offset ) != 0 ) ++offset;
				if( offset == packetLength ) return true;
				const size_t length = offset - start;
				if( length >= EnhancedBookLineBytes ) return true;
				update.lines.emplace_back( reinterpret_cast<const char *>( &tSock->Buffer()[start] ), length );
				++offset;
			}
			updates.push_back( update );
		}
		if( offset != packetLength ) return true;
		if( !FileExists( fileName ))
		{
			Books->CreateBook( fileName, tSock->CurrcharObj(), mBook );
		}

		std::string data;
		UI16 maxPages = 0;
		BookLayout layout;
		if( !LoadWritableBook( fileName, data, maxPages, layout )) return true;
		bool changed = false;
		bool expand = false;
		for( const auto &update : updates )
		{
			if( update.number > maxPages ) return true;
			if( update.request ) continue;
			changed = true;
			if( enhanced || update.lines.size() > layout.lines ) expand = true;
			for( const auto &line : update.lines ) if( line.size() >= layout.bytes ) expand = true;
		}
		if( expand && layout.lines == ClassicBookLines )
		{
			const BookLayout expanded{ EnhancedBookLines, EnhancedBookLineBytes };
			std::string newData = data.substr( 0, BookHeaderSize );
			newData.resize( BookHeaderSize + maxPages * expanded.PageBytes(), '\0' );
			for( size_t page = 0; page < maxPages; ++page )
			{
				for( size_t line = 0; line < layout.lines; ++line )
					newData.replace( BookHeaderSize + page * expanded.PageBytes() + line * expanded.bytes, layout.bytes,
						data, BookHeaderSize + page * layout.PageBytes() + line * layout.bytes, layout.bytes );
			}
			data = std::move( newData );
			layout = expanded;
		}
		for( const auto &update : updates )
		{
			if( update.request ) continue;
			const size_t first = BookHeaderSize + ( update.number - 1 ) * layout.PageBytes();
			const size_t lineLimit = enhanced ? layout.lines : std::min( layout.lines, ClassicBookLines );
			// Classic edits cannot erase the additional EC-only lines.
			std::fill_n( data.begin() + first, lineLimit * layout.bytes, '\0' );
			for( size_t line = 0; line < update.lines.size(); ++line )
				data.replace( first + line * layout.bytes, update.lines[line].size(), update.lines[line] );
		}
		if( changed && !AtomicFile::CommitBatch({ { fileName, data } }).success )
		{
			Console.Error( "Failed to write book page: " + fileName );
			return true;
		}
		for( const auto &update : updates )
			if( update.request ) SendWritablePage( tSock, mBook, update.number, ReadBookPage( data, layout, update.number - 1, enhanced ));
	}
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBooks::DeleteBook()
//|	Date		-	11/5/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Deletes the .bok file associated with the book item
//o------------------------------------------------------------------------------------------------o
void CBooks::DeleteBook( CItem *id )
{
	std::string fileName = cwmWorldState->ServerData()->Directory( CSDDP_BOOKS ) + oldstrutil::number( id->GetSerial(), 16 ) + std::string( ".bok" );
	[[maybe_unused]] int removeResult = remove( fileName.c_str() );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CBooks::CreateBook()
//|	Date		-	11/5/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Formats a newly created .bok file, this must be done with any new book file
//o------------------------------------------------------------------------------------------------o
void CBooks::CreateBook( const std::string& fileName, CChar *mChar, CItem *mBook )
{
	char wBuffer[2];
	char line[34];
	char titleBuff[62];
	char authBuff[32];

	UI16 maxpages = static_cast<UI16>(mBook->GetTempVar( CITV_MOREY ));
	if( maxpages < 1 || maxpages > 255 )
	{
		maxpages = 16;
	}

	const std::string author	= mChar->GetName();
	const std::string title		= "a book";

	memset( line, 0x00, 34 );
	memset( titleBuff, 0x00, 62 );
	memset( authBuff, 0x00, 32 );

	strncopy( titleBuff, 62, title.c_str(), 61 );
	strncopy( authBuff, 32, author.c_str(), 31 );

	std::ofstream file( fileName.c_str(), std::ios::out | std::ios::binary | std::ios::trunc );

	file.seekp( 0, std::ios::beg );

	file.write( titleBuff, 62 );
	file.write( authBuff, 32 );

	wBuffer[0] = static_cast<SI08>( maxpages >> 8 );
	wBuffer[1] = static_cast<SI08>( maxpages % 256 );
	file.write(( const char * )&wBuffer, 2 );

	for( UI16 i = 0; i < maxpages; ++i )
	{
		for( UI08 lineNum = 0; lineNum < 8; ++lineNum )
		{
			file.write(( const char * )&line, 34 );
		}
	}

	file.close();
}
