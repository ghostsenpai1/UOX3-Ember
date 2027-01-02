//o------------------------------------------------------------------------------------------------o
//|	File		-	msgboard.cpp
//|	Date		-	16/04/1999
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Message Board Handling
//o------------------------------------------------------------------------------------------------o
//| Changes		-	Version History
//|
//|						1.0			16th April 1999 - 0.69.03
//|						Initial implimentation
//|
//|						1.1			19th January 2000 - 0.70.02
//|						Additional features added to messageboard
//|						Escort quests added / integrated with message board enhancements
//|
//|						2.0			10th August 2005 - 0.98-3.0g
//|						Complete rewrite of msgboard.cpp
//|						Modified file i/o to use fstreams for faster file reads/writes.
//|						Completely re-formatted the message board files to remove the need for two files, and reduce waste.
//|						Made use of packet classes to simplify sending & receiving data from the client.
//|						Added a maintenance function that will automatically clean up the message board files.
//|						Added support for message board file deletion upon deleting the associated world object.
//|
//o------------------------------------------------------------------------------------------------o
#include "uox3.h"
#include "msgboard.h"
#include "CJSMapping.h"
#include "cScript.h"
#include "townregion.h"
#include "cServerDefinitions.h"
#include "ssection.h"
#include "cEffects.h"
#include "CPacketSend.h"
#include "classes.h"
#include "Dictionary.h"
#include "StringUtility.hpp"
#include "osunique.hpp"
#include <filesystem>
#include <sstream>
#include <set>
#include <cstring>
#include "AtomicFile.h"

using namespace std::string_literals;
ItemTypes FindItemType( CItem *i );
// Packet framing and the existing BBF record format remain native. Gameplay
// permissions are delegated to the board policy script after structural checks.
static auto BoardPath( const std::string &name ) -> std::filesystem::path
{
	const auto dir = cwmWorldState->ServerData()->Directory( CSDDP_MSGBOARD );
	return std::filesystem::path( dir.empty() ? "./msgboards" : dir ) / name;
}

static bool BoardAccess( CSocket *sock, SERIAL serial, const char *action, UI08 scope = PT_LOCAL )
{
	auto player = sock->CurrcharObj();
	auto board = CalcItemObjFromSer( serial );
	if( !ValidateObject( player ) || !ValidateObject( board ) || FindItemType( board ) != IT_MESSAGEBOARD ||
		player->WorldNumber() != board->WorldNumber() || player->GetInstanceId() != board->GetInstanceId() ||
		!ObjInRange( player, board, 3 ) || scope < PT_GLOBAL || scope > PT_LOCAL ) return false;
	auto script = JSMapping->GetScript( static_cast<UI16>( 8035 ));
	return script != nullptr && script->OnMessageBoardAccess( player, board, action, scope );
}

static bool BoardContentAllowed( CChar *player, const std::string &subject, const std::string &body, const char *source )
{
	auto script = JSMapping->GetScript( static_cast<UI16>( 8035 ));
	// Never publish unchecked content if the moderation script cannot be called.
	return script != nullptr && script->OnMessageBoardContent( player, subject, body, source );
}

// Read exactly one bounded record. A false return with failbit means corrupt
// or truncated data, not a deleted post. Never seek backwards on untrusted sizes.
static bool ReadBoardRecord( std::istream &file, MsgBoardPost_st &post )
{
	post = MsgBoardPost_st{};
	unsigned char header[2]{};
	if( !file.read( reinterpret_cast<char *>( header ), 2 )) return false;
	const size_t size = ( static_cast<size_t>( header[0] ) << 8 ) | header[1];
	if( size < 15 ) { file.setstate( std::ios::failbit ); return false; }
	std::vector<unsigned char> bytes( size - 2 );
	if( !file.read( reinterpret_cast<char *>( bytes.data() ), bytes.size() )) return false;
	size_t offset = 0, end = bytes.size() - 4;
	auto serialAt = [&bytes]( size_t pos ) -> SERIAL
	{
		return ( static_cast<SERIAL>( bytes[pos] ) << 24 ) | ( static_cast<SERIAL>( bytes[pos+1] ) << 16 ) |
			( static_cast<SERIAL>( bytes[pos+2] ) << 8 ) | bytes[pos+3];
	};
	auto readString = [&]( char *dest, size_t capacity, UI08 &length )
	{
		if( offset >= end ) return false;
		length = bytes[offset++];
		if( length == 0 || length > capacity || length > end - offset ) return false;
		std::memcpy( dest, bytes.data() + offset, length );
		dest[length-1] = 0;
		offset += length;
		return true;
	};
	post.size = static_cast<UI16>( size );
	post.toggle = bytes[offset++];
	post.parentSerial = serialAt( offset ); offset += 4;
	post.serial = serialAt( end );
	if( !readString( post.poster, sizeof( post.poster ), post.posterLen ) ||
		!readString( post.subject, sizeof( post.subject ), post.subjectLen ) ||
		!readString( post.date, sizeof( post.date ), post.dateLen ) || offset >= end )
	{
		file.setstate( std::ios::failbit ); return false;
	}
	post.lines = bytes[offset++];
	for( unsigned i = 0; i < post.lines; ++i )
	{
		if( offset >= end ) { file.setstate( std::ios::failbit ); return false; }
		const size_t len = bytes[offset++];
		if( len == 0 || len > end - offset ) { file.setstate( std::ios::failbit ); return false; }
		std::string line( reinterpret_cast<const char *>( bytes.data() + offset ), len );
		line.back() = '\0'; post.msgBoardLine.push_back( std::move( line )); offset += len;
	}
	if( offset != end ) { file.setstate( std::ios::failbit ); return false; }
	return true;
}

static bool LoadBoardRecords( const std::filesystem::path &path, std::vector<MsgBoardPost_st> &posts )
{
	std::ifstream file( path, std::ios::binary );
	if( !file ) return false;
	while( file.peek() != std::char_traits<char>::eof() )
	{
		MsgBoardPost_st post;
		if( !ReadBoardRecord( file, post )) return false;
		posts.push_back( std::move( post ));
	}
	return !file.bad();
}

// The crier reads the same live records as bulletin boards. Local player posts
// are deliberately excluded; only world announcements and regional notices travel.
static std::string TownNewsFile( CChar *npc, UI08 scope )
{
	if( scope == PT_GLOBAL ) return "global.bbf";
	if( !ValidateObject( npc ) || !npc->IsNpc() ) return {};
	if( scope == PT_REGIONAL )
	{
		auto region = CalcRegionFromXY( npc->GetX(), npc->GetY(), npc->WorldNumber(), npc->GetInstanceId() );
		if( region ) return "region"s + oldstrutil::number( region->GetRegionNum() ) + ".bbf";
	}
	return {};
}

std::vector<MsgBoardPost_st> GetTownNewsPosts( CChar *npc, UI08 scope, size_t limit )
{
	std::vector<MsgBoardPost_st> posts;
	const auto name = TownNewsFile( npc, scope );
	if( name.empty() || !limit ) return posts;
	std::ifstream file( BoardPath( name ), std::ios::binary );
	while( file && file.peek() != std::char_traits<char>::eof() )
	{
		MsgBoardPost_st post;
		if( !ReadBoardRecord( file, post )) break;
		if( post.toggle != 0x05 && post.toggle != QT_ESCORTQUEST ) continue;
		if( post.toggle == 0x05 && post.parentSerial ) continue;
		if( post.toggle == QT_ESCORTQUEST )
		{
			auto escort = CalcCharObjFromSer( post.parentSerial );
			if( !ValidateObject( escort ) || escort->GetQuestType() != QT_ESCORTQUEST || ValidateObject( escort->GetOwnerObj() )) continue;
		}
		if( posts.size() == limit ) posts.erase( posts.begin() );
		posts.push_back( std::move( post ));
	}
	std::reverse( posts.begin(), posts.end() );
	return posts;
}

static UI08 CopyBoardString( char *dest, size_t capacity, const std::string &src )
{
	const size_t length = std::min( src.find( '\0' ), std::min( src.size(), std::min( capacity - 1, size_t( 254 ))));
	std::memcpy( dest, src.data(), length ); dest[length] = 0;
	return static_cast<UI08>( length + 1 );
}
//o------------------------------------------------------------------------------------------------o
//|	Function	-	GetMsgBoardFile()
//|	Date		-	8/6/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Creates the proper MessageBoard filename based on the messageType and board Serial
//o------------------------------------------------------------------------------------------------o
std::string GetMsgBoardFile( const SERIAL msgBoardSer, const UI08 msgType )
{
	auto board = CalcItemObjFromSer( msgBoardSer );
	if( !ValidateObject( board ) || FindItemType( board ) != IT_MESSAGEBOARD ) return {};
	switch( msgType )
	{
		case PT_GLOBAL: return "global.bbf";
		case PT_REGIONAL:
		{
			auto region = CalcRegionFromXY( board->GetX(), board->GetY(), board->WorldNumber(), board->GetInstanceId() );
			return region ? "region"s + oldstrutil::number( region->GetRegionNum() ) + ".bbf" : std::string{};
		}
		case PT_LOCAL: return oldstrutil::number( msgBoardSer, 16 ) + ".bbf";
		default: return {};
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardOpen()
//|	Date		-	7/16/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Opens the Messageboard and Advises the client of the messages
//o------------------------------------------------------------------------------------------------o
void MsgBoardOpen( CSocket *mSock )
{
	const SERIAL board = mSock->GetDWord( 1 );
	if( !BoardAccess( mSock, board, "open" )) return;
	mSock->PostClear();
	mSock->PostAckCount( 0 );
	mSock->MessageBoardSerial( board );
	CPOpenMessageBoard open( mSock ); mSock->Send( &open );
	CPSendMsgBoardPosts list;
	for( UI08 scope = PT_GLOBAL; scope <= PT_LOCAL && mSock->PostCount() < MAXPOSTS; ++scope )
	{
		const auto name = GetMsgBoardFile( board, scope );
		if( name.empty() ) continue;
		std::ifstream file( BoardPath( name ), std::ios::binary );
		while( file && file.peek() != std::char_traits<char>::eof() && mSock->PostCount() < MAXPOSTS )
		{
			MsgBoardPost_st post;
			if( !ReadBoardRecord( file, post )) break;
			if( !post.toggle ) continue;
			list.CopyData( mSock, post.serial, post.toggle, board ); mSock->PostAcked( post.serial );
		}
	}
	if( mSock->PostCount() || mSock->IsEnhancedClient() ) { list.Finalize(); mSock->Send( &list ); }
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardList()
//|	Date		-	7/16/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Sends the summary of each message to the client
//o------------------------------------------------------------------------------------------------o
void MsgBoardList( CSocket *mSock )
{
	const SERIAL board = mSock->GetDWord( 4 );
	if( !BoardAccess( mSock, board, "read" ) || mSock->MessageBoardSerial() != board ) return;
	if( mSock->IsEnhancedClient() )
	{
		const auto serial = mSock->GetDWord( 8 ) & ~BASEITEMSERIAL;
		const auto scope = static_cast<UI08>( serial >> 24 );
		const auto name = GetMsgBoardFile( board, scope );
		if( name.empty() ) return;
		std::ifstream file( BoardPath( name ), std::ios::binary );
		while( file && file.peek() != std::char_traits<char>::eof() )
		{
			MsgBoardPost_st post;
			if( !ReadBoardRecord( file, post )) break;
			if( post.serial != serial || !post.toggle ) continue;
			if( post.toggle != 0x05 ) post.parentSerial = 0;
			CPOpenMsgBoardPost packet( mSock, post, false ); mSock->Send( &packet );
			return;
		}
		return;
	}
	for( UI08 scope = PT_GLOBAL; scope <= PT_LOCAL && mSock->PostCount(); ++scope )
	{
		const auto name = GetMsgBoardFile( board, scope );
		if( name.empty() ) continue;
		std::ifstream file( BoardPath( name ), std::ios::binary );
		while( file && mSock->PostCount() && file.peek() != std::char_traits<char>::eof() )
		{
			MsgBoardPost_st post;
			if( !ReadBoardRecord( file, post )) break;
			for( auto ack = mSock->FirstPostAck(); !mSock->FinishedPostAck(); ack = mSock->NextPostAck() )
			{
				if( post.serial != ack ) continue;
				mSock->RemovePostAck();
				if( post.toggle )
				{
					if( post.toggle != 0x05 ) post.parentSerial = 0;
					CPOpenMsgBoardPost packet( mSock, post, false ); mSock->Send( &packet );
				}
				break;
			}
		}
	}
	mSock->PostClear(); mSock->PostAckCount( 0 );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	GetMaxSerial()
//|	Date		-	7/22/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Updates nextMsgId with the next available message serial.
//o------------------------------------------------------------------------------------------------o


//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardWritePost()
//|	Date		-	8/10/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Writes a new post to the .bbf file
//o------------------------------------------------------------------------------------------------o
void MsgBoardWritePost( std::ostream& mFile, const MsgBoardPost_st& msgBoardPost )
{
	char wBuffer[4];

	// Add post size to 2 bytes of buffer, and write buffer to file
	wBuffer[0] = static_cast<SI08>( msgBoardPost.size >> 8 );
	wBuffer[1] = static_cast<SI08>( msgBoardPost.size % 256 );
	mFile.write(( const char * )&wBuffer, 2 );

	// Write the value of Toggle as the next byte
	mFile.write(( const char * )&msgBoardPost.toggle, 1 );

	// Add parent serial to 4 bytes of buffer, and write buffer to file
	wBuffer[0] = static_cast<SI08>( msgBoardPost.parentSerial >> 24 );
	wBuffer[1] = static_cast<SI08>( msgBoardPost.parentSerial >> 16 );
	wBuffer[2] = static_cast<SI08>( msgBoardPost.parentSerial >> 8 );
	wBuffer[3] = static_cast<SI08>( msgBoardPost.parentSerial % 256 );
	mFile.write(( const char * )&wBuffer, 4 );

	// Write length of poster's name as next byte, and
	// then write poster's name as next X bytes
	mFile.write(( const char * )&msgBoardPost.posterLen, 1 );
	mFile.write(( const char * )&msgBoardPost.poster, msgBoardPost.posterLen );

	// Write length of post's subject in next byte, and
	// then write post subject as next X bytes
	mFile.write(( const char * )&msgBoardPost.subjectLen, 1 );
	mFile.write(( const char * )&msgBoardPost.subject, msgBoardPost.subjectLen );

	// Write length of post's date string in next byte, and
	// then write date string as next X bytes
	mFile.write(( const char * )&msgBoardPost.dateLen, 1 );
	mFile.write(( const char * )&msgBoardPost.date, msgBoardPost.dateLen );

	// Write number of lines in post as next byte, and
	// then loop through each line
	mFile.write(( const char * )&msgBoardPost.lines, 1 );
	std::for_each( msgBoardPost.msgBoardLine.begin(), msgBoardPost.msgBoardLine.end(), [&mFile]( const std::string &entry )
	{
		// Write length of line as next byte, and
		// then write the line as next X bytes
		auto lineSize = static_cast<UI08>( entry.size() );
		mFile.write(( const char * )&lineSize, 1 );
		mFile.write( entry.c_str(), lineSize );
	});

	// Finally, add actual post serial to 4 bytes of buffer, and write buffer to file
	wBuffer[0] = static_cast<SI08>( msgBoardPost.serial >> 24 );
	wBuffer[1] = static_cast<SI08>( msgBoardPost.serial >> 16 );
	wBuffer[2] = static_cast<SI08>( msgBoardPost.serial >> 8 );
	wBuffer[3] = static_cast<SI08>( msgBoardPost.serial % 256 );
	mFile.write(( const char * )&wBuffer, 4 );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardWritePost()
//|	Date		-	7/22/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Writes a new post to the .bbf file, returning the messages SERIAL
//o------------------------------------------------------------------------------------------------o
SERIAL MsgBoardWritePost( MsgBoardPost_st& post, const std::string& fileName, const PostTypes scope )
{
	if( fileName.empty() || post.msgBoardLine.size() > 255 ) return INVALIDSERIAL;
	const auto path = BoardPath( fileName );
	std::error_code error;
	const bool exists = std::filesystem::exists( path, error );
	if( error ) return INVALIDSERIAL;
	std::vector<MsgBoardPost_st> previous;
	if( exists && !LoadBoardRecords( path, previous )) return INVALIDSERIAL;
	const SERIAL base = static_cast<SERIAL>( scope ) << 24;
	SERIAL next = base;
	for( const auto &old : previous )
	{
		if(( old.serial >> 24 ) != static_cast<SERIAL>( scope ) || old.serial >= base + 0x00FFFFFE ) return INVALIDSERIAL;
		next = std::max( next, old.serial + 1 );
	}
	auto now = std::chrono::system_clock::to_time_t( std::chrono::system_clock::now() );
	struct tm stamp{}; lcltime( now, stamp );
	post.dateLen = CopyBoardString( post.date, sizeof( post.date ), oldstrutil::format( "Day %i @ %i:%02i", stamp.tm_yday+1, stamp.tm_hour, stamp.tm_min ));
	size_t size = 15 + post.posterLen + post.subjectLen + post.dateLen;
	for( const auto &line : post.msgBoardLine )
	{
		if( line.empty() || line.size() > 253 ) return INVALIDSERIAL;
		size += 1 + line.size();
	}
	// Full-post packets add client-specific formatting bytes to each line.
	if( size + 16 + 5 * post.msgBoardLine.size() > 65535 ) return INVALIDSERIAL;
	post.size = static_cast<UI16>( size ); post.serial = next; post.lines = static_cast<UI08>( post.msgBoardLine.size() );
	std::ostringstream encoded( std::ios::binary | std::ios::out );
	for( const auto &old : previous ) MsgBoardWritePost( encoded, old );
	MsgBoardWritePost( encoded, post );
	if( !encoded ) return INVALIDSERIAL;
	auto result = AtomicFile::CommitBatch({ { path, encoded.str() } });
	if( !result.success ) { Console.Error( "Failed to commit message board post" ); return INVALIDSERIAL; }
	return next;
}

bool PublishTownNewsPost( CChar *player, CChar *npc, UI08 scope, const std::string &subject, const std::string &body )
{
	if( !ValidateObject( player ) || player->IsNpc() || player->IsDead() || !player->GetSocket() ||
		player->GetCommandLevel() < CL_GM || player->GetCommandLevel() < cwmWorldState->ServerData()->MsgBoardPostingLevel() ||
		!ValidateObject( npc ) || !npc->IsNpc() || npc->IsDead() || player->WorldNumber() != npc->WorldNumber() ||
		player->GetInstanceId() != npc->GetInstanceId() || !ObjInRange( player, npc, 3 )) return false;
	const auto name = TownNewsFile( npc, scope );
	if( name.empty() || subject.empty() || subject.size() > 254 || body.empty() || body.size() > 252 ||
		subject.find( '\0' ) != std::string::npos || body.find( '\0' ) != std::string::npos ) return false;
	if( !BoardContentAllowed( player, subject, body, "town crier" )) return false;
	MsgBoardPost_st post;
	post.toggle = 0x05;
	post.posterLen = CopyBoardString( post.poster, sizeof( post.poster ), player->GetName() );
	post.subjectLen = CopyBoardString( post.subject, sizeof( post.subject ), subject );
	post.msgBoardLine.push_back( body + '\0' );
	return MsgBoardWritePost( post, name, static_cast<PostTypes>( scope )) != INVALIDSERIAL;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardPost()
//|	Date		-	7/22/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Handles the client requesting to post a new message
//o------------------------------------------------------------------------------------------------o
void MsgBoardPost( CSocket *sock )
{
	auto player = sock->CurrcharObj();
	if( !ValidateObject( player )) return;
	const auto scope = static_cast<PostTypes>( player->GetPostType() );
	const auto board = sock->GetDWord( 4 );
	if( !BoardAccess( sock, board, "post", scope ) || sock->MessageBoardSerial() != board ) return;
	const size_t length = sock->GetWord( 1 );
	if( length < 14 || length > static_cast<size_t>( sock->InLength() )) return;
	const UI08 *data = sock->Buffer();
	size_t offset = 12;
	auto readText = [&]( std::string &text )
	{
		if( offset >= length ) return false;
		const size_t n = data[offset++];
		if( n > length-offset ) return false;
		text.assign( reinterpret_cast<const char *>( data+offset ), n ); offset += n;
		const auto nullPos = text.find( '\0' ); if( nullPos != std::string::npos ) text.resize( nullPos );
		return true;
	};
	MsgBoardPost_st post; post.toggle = 0x05;
	post.parentSerial = sock->GetDWord( 8 ) & ~BASEITEMSERIAL;
	const auto name = GetMsgBoardFile( board, scope );
	if( name.empty() ) return;
	if( post.parentSerial )
	{
		if( scope != PT_LOCAL || ( post.parentSerial >> 24 ) != PT_LOCAL )
		{ sock->SysMessage( 729 ); return; }
		std::vector<MsgBoardPost_st> records;
		if( !LoadBoardRecords( BoardPath( name ), records ) ||
			std::none_of( records.begin(), records.end(), [&](const auto &p){ return p.toggle == 0x05 && p.serial == post.parentSerial; })) return;
	}
	std::string subject;
	if( !readText( subject ) || subject.empty() || offset >= length ) return;
	post.posterLen = CopyBoardString( post.poster, sizeof( post.poster ), player->GetName() );
	post.subjectLen = CopyBoardString( post.subject, sizeof( post.subject ), subject );
	const unsigned count = data[offset++];
	std::string body;
	for( unsigned i = 0; i < count; ++i )
	{
		std::string line;
		if( !readText( line ) || line.size() > 252 ) return;
		if( i ) body += '\n';
		body += line;
		line.push_back( '\0' ); post.msgBoardLine.push_back( std::move( line ));
	}
	if( offset != length ) return;
	if( !BoardContentAllowed( player, subject, body, "message board" )) return;
	const auto id = MsgBoardWritePost( post, name, scope );
	if( id != INVALIDSERIAL )
	{
		CPAddItemToCont packet;
		if( sock->ClientVerShort() >= CVS_6017 || sock->IsEnhancedClient() ) packet.UOKRFlag( true );
		packet.Serial( id | BASEITEMSERIAL ); packet.Model( 0x0EB0 ); packet.NumItems( 1 ); packet.Container( board ); sock->Send( &packet );
		sock->PostClear(); sock->PostAckCount( 0 ); sock->PostAcked( id );
	}
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardReadPost()
//|	Date		-	8/10/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Reads in a post from its specified file.
//o------------------------------------------------------------------------------------------------o


//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardOpenPost()
//|	Date		-	7/16/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Opens a post on a message board when double clicked.
//o------------------------------------------------------------------------------------------------o
void MsgBoardOpenPost( CSocket *sock )
{
	const auto board = sock->GetDWord( 4 );
	const auto scope = static_cast<UI08>( sock->GetByte( 8 ) - 0x40 );
	if( !BoardAccess( sock, board, "read", scope ) || sock->MessageBoardSerial() != board ) return;
	const auto name = GetMsgBoardFile( board, scope );
	if( name.empty() ) return;
	const SERIAL id = sock->GetDWord( 8 ) - BASEITEMSERIAL;
	std::ifstream file( BoardPath( name ), std::ios::binary );
	while( file && file.peek() != std::char_traits<char>::eof() )
	{
		MsgBoardPost_st post;
		if( !ReadBoardRecord( file, post )) break;
		if( post.toggle && post.serial == id )
		{
			// The full post protocol adds two bytes to each line's length.
			for( auto &line : post.msgBoardLine ) if( line.size() > 253 ) { line.resize( 253 ); line.back() = 0; }
			if( static_cast<size_t>( post.size ) + 256 + 5 * post.msgBoardLine.size() > 65535 ) return;
			CPOpenMsgBoardPost packet( sock, post, true ); sock->Send( &packet ); return;
		}
	}
	sock->SysMessage( 732 );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardRemovePost()
//|	Date		-	7/17/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes a post from a message board
//|
//|						Note: The client should trigger this function, but I have
//|						been unable to find a way through the client to send the
//|						remove post packet.
//o------------------------------------------------------------------------------------------------o
void MsgBoardRemovePost( CSocket *sock )
{
	const auto board = sock->GetDWord( 4 );
	const auto scope = static_cast<UI08>( sock->GetByte( 8 ) - 0x40 );
	if( !BoardAccess( sock, board, "remove", scope ) || sock->MessageBoardSerial() != board ) return;
	const auto name = GetMsgBoardFile( board, scope );
	if( name.empty() ) return;
	const auto path = BoardPath( name );
	std::vector<MsgBoardPost_st> posts;
	if( !LoadBoardRecords( path, posts )) return;
	const SERIAL id = sock->GetDWord( 8 ) - BASEITEMSERIAL;
	if( std::none_of( posts.begin(), posts.end(), [id]( const auto &p ){ return p.toggle && p.serial == id; })) return;
	std::set<SERIAL> remove{ id };
	// Resolve the entire reply tree, not just direct replies.
	for( bool changed = true; changed; )
	{
		changed = false;
		for( const auto &p : posts )
			if( p.toggle == 0x05 && remove.count( p.parentSerial ) && remove.insert( p.serial ).second ) changed = true;
	}
	std::ostringstream encoded( std::ios::binary | std::ios::out );
	for( auto &p : posts )
	{
		if( remove.count( p.serial )) p.toggle = 0;
		MsgBoardWritePost( encoded, p );
	}
	if( !AtomicFile::CommitBatch({ { path, encoded.str() } }).success ) return;
	for( auto serial : remove )
	{
		CPRemoveItem packet; packet.Serial( serial | BASEITEMSERIAL ); sock->Send( &packet );
	}
	sock->SysMessage( 734 );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	CPIMsgBoardEvent::Handle()
//|	Date		-	7/22/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Handles a mesage board event from the client.
//o------------------------------------------------------------------------------------------------o
bool CPIMsgBoardEvent::Handle( void )
{
	if( tSock->GetByte( 0 ) == 0x06 ) { MsgBoardOpen( tSock ); return true; }
	const auto length = tSock->GetWord( 1 );
	if( length < 12 || length > tSock->InLength() ) return true;
	const auto action = tSock->GetByte( 3 );
	switch( action )
	{
		case 3: MsgBoardOpenPost( tSock ); break;
		case 4:
			if( tSock->IsEnhancedClient() ) { MsgBoardList( tSock ); break; }
			if( !tSock->PostCount() || tSock->MessageBoardSerial() != tSock->GetDWord( 4 ) ||
				!BoardAccess( tSock, tSock->GetDWord( 4 ), "read" )) break;
			tSock->PostAckCount( tSock->PostAckCount()+1 );
			if( tSock->PostAckCount() >= tSock->PostCount() ) MsgBoardList( tSock );
			break;
		case 5: MsgBoardPost( tSock ); break;
		case 6: MsgBoardRemovePost( tSock ); break;
		default: break;
	}
	return true;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardPostQuest()
//|	Date		-	7/23/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Creates an escort quest post on regional messageboards
//o------------------------------------------------------------------------------------------------o
auto MsgBoardPostQuest( CChar *mNPC, const QuestTypes questType ) -> bool
{
	MsgBoardPost_st msgBoardPost;
	std::string sect;
	auto fileName = "region"s + oldstrutil::number( mNPC->GetQuestOrigRegion() ) + ".bbf"s;
	CScriptSection *EscortData = nullptr, *Escort = nullptr;
	size_t totalEntries = 0;
	std::string tmpSubject = "";

	switch( questType )
	{
		case QT_ESCORTQUEST:
			msgBoardPost.toggle		= QT_ESCORTQUEST;
			tmpSubject				= Dictionary->GetEntry( 735 ); // Escort: Needed!
			Escort					= FileLookup->FindEntry( "ESCORTS", msgboard_def );
			if( Escort == nullptr )
			{
				return false;
			}

			totalEntries = Escort->NumEntries();
			if( totalEntries == 0 )
			{
				Console.Error( "MsgBoardPostQuest() No msgboard dfn entries found" );
				return false;
			}

			Escort->MoveTo( RandomNum( static_cast<size_t>( 0 ), totalEntries - 1 ));
			sect = "ESCORT "s + Escort->GrabData();
			EscortData	= FileLookup->FindEntry( sect, msgboard_def );
			if( EscortData == nullptr )
			{
				Console.Error( oldstrutil::format( "MsgBoardPostQuest() Couldn't find entry %s", sect.c_str() ));
				return false;
			}
			{
				auto dest = cwmWorldState->townRegions.find( mNPC->GetQuestDestRegion() );
				if( dest == cwmWorldState->townRegions.end() || !dest->second || !mNPC->GetRegion() ) return false;
				std::vector<MsgBoardPost_st> existing;
				if( LoadBoardRecords( BoardPath( fileName ), existing ) &&
					std::any_of( existing.begin(), existing.end(), [mNPC]( const auto &p ){ return p.toggle == QT_ESCORTQUEST && p.parentSerial == mNPC->GetSerial(); })) return true;
				for( const auto &sec : EscortData->collection() )
				{
					if( msgBoardPost.msgBoardLine.size() >= 255 ) break;
					std::string fullLine;
					const auto &line = sec->tag;
					for( size_t pos = 0; pos < line.size(); ++pos )
					{
						if( line[pos] == '%' && pos + 1 < line.size() )
						{
							switch( line[pos+1] )
							{
								case 'n': fullLine += mNPC->GetName(); ++pos; continue;
								case 'l': fullLine += oldstrutil::format( "%d %d", mNPC->GetX(), mNPC->GetY() ); ++pos; continue;
								case 't': fullLine += GetNpcDictTitle( mNPC ); ++pos; continue;
								case 'r': fullLine += dest->second->GetName(); ++pos; continue;
								case 'R': fullLine += mNPC->GetRegion()->GetName(); ++pos; continue;
							}
						}
						fullLine += line[pos];
					}
					if( fullLine.size() > 252 ) fullLine.resize( 252 );
					fullLine.push_back( '\0' );
					msgBoardPost.msgBoardLine.push_back( std::move( fullLine ));
				}
			}
			break;
		case QT_BOUNTYQUEST:
			tmpSubject				= Dictionary->GetEntry( 736 ); //  Bounty: Reward!
			msgBoardPost.toggle		= QT_BOUNTYQUEST;
			break;
		case QT_ITEMQUEST:
			tmpSubject				= Dictionary->GetEntry( 737 ); //  Lost valuable item.
			msgBoardPost.toggle		= QT_ITEMQUEST;
			break;
		default:
			Console.Error( oldstrutil::format( "MsgBoardPostQuest() Invalid questType %d", questType ));
			return false;
	}

	msgBoardPost.lines = static_cast<UI08>( msgBoardPost.msgBoardLine.size() );

	msgBoardPost.subjectLen = CopyBoardString( msgBoardPost.subject, sizeof( msgBoardPost.subject ), tmpSubject );

	msgBoardPost.posterLen = CopyBoardString( msgBoardPost.poster, sizeof( msgBoardPost.poster ), mNPC->GetName() );

	msgBoardPost.parentSerial = mNPC->GetSerial();

	if( MsgBoardWritePost( msgBoardPost, fileName, PT_REGIONAL ) != INVALIDSERIAL )
	{
		return true;
	}

	return false;
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardQuestEscortCreate()
//|	Date		-	7/23/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Creates an escort quest assigning it a valid escort region
//o------------------------------------------------------------------------------------------------o
bool EscortAction( CChar *player, CChar *escort, const char *action )
{
	if( !ValidateObject( escort ) || !escort->IsNpc() ) return false;
	auto script = JSMapping->GetScript( static_cast<UI16>( 8034 ));
	return script && script->OnEscortAction( player, escort, action );
}

bool MsgBoardQuestEscortCreate( CChar *mNPC )
{
	return EscortAction( nullptr, mNPC, "create" );
}

//o------------------------------------------------------------------------------------------------o
void MsgBoardQuestEscortRemovePost( CChar *npc )
{
	if( !npc ) return;
	const auto path = BoardPath( "region"s + oldstrutil::number( npc->GetQuestOrigRegion() ) + ".bbf" );
	std::vector<MsgBoardPost_st> posts;
	if( !LoadBoardRecords( path, posts )) return;
	bool changed = false;
	std::ostringstream encoded( std::ios::binary | std::ios::out );
	for( auto &post : posts )
	{
		if( post.toggle == QT_ESCORTQUEST && post.parentSerial == npc->GetSerial() ) { post.toggle = 0; changed = true; }
		MsgBoardWritePost( encoded, post );
	}
	if( changed && !AtomicFile::CommitBatch({ { path, encoded.str() } }).success )
		Console.Error( "Failed to remove escort notice" );
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardRemoveFile()
//|	Date		-	8/10/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Removes the MessageBoard .bbf file attached to the specified serial
//o------------------------------------------------------------------------------------------------o
void MsgBoardRemoveFile( const SERIAL msgBoardSer )
{
	std::string fileName;

	if( !cwmWorldState->ServerData()->Directory( CSDDP_MSGBOARD ).empty() )
	{
		fileName = cwmWorldState->ServerData()->Directory( CSDDP_MSGBOARD );
	}

	fileName = BoardPath( oldstrutil::number( msgBoardSer, 16 ) + ".bbf" ).string();

	[[maybe_unused]] int removeResult = remove( fileName.c_str() );

	Console.Print( oldstrutil::format( "Deleted MessageBoard file for Board Serial 0x%X\n", msgBoardSer ));
}

//o------------------------------------------------------------------------------------------------o
//|	Function	-	MsgBoardMaintenance()
//|	Date		-	8/10/2005
//o------------------------------------------------------------------------------------------------o
//|	Purpose		-	Finds all .bbf files and cleans any deleted posts from them
//|							It will also remove any empty .bbf files if necessary.
//o------------------------------------------------------------------------------------------------o
void MsgBoardMaintenance( void )
{
	std::error_code ec;
	const auto dir = BoardPath( "" );
	if( !std::filesystem::is_directory( dir, ec )) return;
	for( std::filesystem::directory_iterator it( dir, ec ), end; !ec && it != end; it.increment( ec ))
	{
		const auto path = it->path();
		if( path.extension() != ".bbf" || !it->is_regular_file( ec )) continue;
		std::vector<MsgBoardPost_st> posts;
		if( !LoadBoardRecords( path, posts )) { Console.Warning( "Malformed message board preserved: " + path.string() ); continue; }
		bool changed = false;
		std::ostringstream encoded( std::ios::binary | std::ios::out );
		for( auto &post : posts )
		{
			if( post.toggle == QT_ESCORTQUEST )
			{
				auto npc = CalcCharObjFromSer( post.parentSerial );
				if( !ValidateObject( npc ) || npc->GetQuestType() != QT_ESCORTQUEST ||
					ValidateObject( npc->GetOwnerObj() )) post.toggle = 0;
			}
			if( !post.toggle ) { changed = true; continue; }
			MsgBoardWritePost( encoded, post );
		}
		if( changed && !AtomicFile::CommitBatch({ { path, encoded.str() } }).success )
			Console.Error( "Failed to compact message board " + path.string() );
	}
}
