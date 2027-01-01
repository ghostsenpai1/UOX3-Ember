// new books readonly -> morex  999
// new books writeable -> morex 666
// predefined books, readonly: neither type 666 nor 999, JSON book ID = more-value
// of course ALL books need a type of 11
#ifndef __books_h
#define __books_h

#include "cChar.h"
class CBooks
{
public:
	void CreateBook( const std::string& fileName, CChar *mChar, CItem *mBook ); // "formats and creates a new bok file"

	void OpenPreDefBook( CSocket *s, CItem *i ); // opens predefined JSON books through JavaScript
	void OpenBook( CSocket *s, CItem *i, bool isWriteable ); // opens new books

	void DeleteBook( CItem *id ); // deletes bok-file.
};

extern CBooks *Books;

#endif
