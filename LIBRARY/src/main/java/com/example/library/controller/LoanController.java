package com.example.library.controller;

import com.example.library.dto.response.MessageResponse;
import com.example.library.model.Book;
import com.example.library.model.Loan;
import com.example.library.model.User;
import com.example.library.repository.BookRepository;
import com.example.library.repository.LoanRepository;
import com.example.library.repository.UserRepository;
import com.example.library.security.UserDetailsImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/loans")
public class LoanController {

    @Autowired
    LoanRepository loanRepository;

    @Autowired
    BookRepository bookRepository;

    @Autowired
    UserRepository userRepository;

    @GetMapping
    public ResponseEntity<?> getLoans() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        UserDetailsImpl userDetails = (UserDetailsImpl) auth.getPrincipal();
        
        boolean isAdmin = userDetails.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        if (isAdmin) {
            return ResponseEntity.ok(loanRepository.findAll());
        } else {
            User user = userRepository.findById(userDetails.getId()).orElse(null);
            return ResponseEntity.ok(loanRepository.findByUser(user));
        }
    }

    @PostMapping("/borrow/{bookId}")
    public ResponseEntity<?> borrowBook(@PathVariable Long bookId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        UserDetailsImpl userDetails = (UserDetailsImpl) auth.getPrincipal();
        
        User user = userRepository.findById(userDetails.getId()).orElse(null);
        if (user == null) return ResponseEntity.badRequest().body(new MessageResponse("Error: User not found"));

        return bookRepository.findById(bookId).map(book -> {
            if (book.getAvailableCopies() <= 0) {
                return ResponseEntity.badRequest().body(new MessageResponse("Error: No copies available"));
            }
            book.setAvailableCopies(book.getAvailableCopies() - 1);
            bookRepository.save(book);

            Loan loan = new Loan(user, book, LocalDate.now());
            loanRepository.save(loan);
            
            return ResponseEntity.ok(new MessageResponse("Book borrowed successfully!"));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/return/{loanId}")
    public ResponseEntity<?> returnBook(@PathVariable Long loanId) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        UserDetailsImpl userDetails = (UserDetailsImpl) auth.getPrincipal();
        
        boolean isAdmin = userDetails.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        return loanRepository.findById(loanId).map(loan -> {
            if (!isAdmin && !loan.getUser().getId().equals(userDetails.getId())) {
                return ResponseEntity.status(403).body(new MessageResponse("Error: Unauthorized to return this loan"));
            }
            if (loan.getReturnDate() != null) {
                return ResponseEntity.badRequest().body(new MessageResponse("Error: Book already returned"));
            }
            
            loan.setReturnDate(LocalDate.now());
            loanRepository.save(loan);

            Book book = loan.getBook();
            book.setAvailableCopies(book.getAvailableCopies() + 1);
            bookRepository.save(book);

            return ResponseEntity.ok(new MessageResponse("Book returned successfully!"));
        }).orElse(ResponseEntity.notFound().build());
    }
}
