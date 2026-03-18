package com.example.library.controller;

import com.example.library.dto.response.MessageResponse;
import com.example.library.model.Book;
import com.example.library.repository.BookRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/books")
public class BookController {

    @Autowired
    BookRepository bookRepository;

    @GetMapping
    public List<Book> getAllBooks() {
        return bookRepository.findAll();
    }

    @PostMapping
    public ResponseEntity<?> addBook(@RequestBody Book book) {
        if (bookRepository.findByIsbn(book.getIsbn()).isPresent()) {
            return ResponseEntity.badRequest().body(new MessageResponse("Error: ISBN already exists!"));
        }
        bookRepository.save(book);
        return ResponseEntity.ok(new MessageResponse("Book added successfully!"));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateBook(@PathVariable Long id, @RequestBody Book bookDetails) {
        return bookRepository.findById(id).map(book -> {
            book.setTitle(bookDetails.getTitle());
            book.setAuthor(bookDetails.getAuthor());
            book.setAvailableCopies(bookDetails.getAvailableCopies());
            if(!book.getIsbn().equals(bookDetails.getIsbn()) && bookRepository.findByIsbn(bookDetails.getIsbn()).isPresent()) {
                return ResponseEntity.badRequest().body(new MessageResponse("Error: New ISBN already belongs to another book!"));
            }
            book.setIsbn(bookDetails.getIsbn());
            bookRepository.save(book);
            return ResponseEntity.ok(new MessageResponse("Book updated successfully!"));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteBook(@PathVariable Long id) {
        return bookRepository.findById(id).map(book -> {
            bookRepository.delete(book);
            return ResponseEntity.ok(new MessageResponse("Book deleted successfully!"));
        }).orElse(ResponseEntity.notFound().build());
    }
}
